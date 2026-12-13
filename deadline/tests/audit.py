"""SQL reconstruction directly from the public archive, independent of src/build.py.
Adaptation of Jan-Felix Klein, MoRoOp 1.0.1. CC BY 4.0. See ../NOTICE.
"""

from pathlib import Path
from datetime import datetime, timezone, timedelta
import json
import argparse
import csv
import sqlite3
import zipfile
import hashlib
import io
import pyarrow.parquet as pq

BASE = Path(__file__).resolve().parents[1]


def ms(t):
    return (
        (t - datetime(1970, 1, 1, tzinfo=timezone.utc)) // timedelta(milliseconds=1)
        if t
        else None
    )


def sql(path):
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.executescript("""
    create table j(g, k, typ, t0, start, due, end, ok, primary key(g,k));
    create table o(g, k, p, goal, beg, end, ok, primary key(g,p));
    create table e(g, p, kind, ts);
    create index e1 on e(g,p,kind);
    create index jo on o(g,k);
    """)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb":
        raise ValueError("unexpected file")
    with zipfile.ZipFile(path) as z:
        for entry in z.namelist():
            group = Path(entry).parent.name
            if entry.endswith("_jobs.parquet"):
                raw = pq.ParquetFile(io.BytesIO(z.read(entry))).read().to_pylist()
                conn.executemany(
                    "insert into j values (?,?,?,?,?,?,?,?)",
                    [
                        (
                            group,
                            t["id"],
                            json.loads(t["payload"])["job_type"],
                            ms(t["release_date"]),
                            ms(t["start_time"]),
                            ms(t["due_date"]),
                            ms(t["finish_time"]),
                            int(t["outcome"] == "SUCCESS"),
                        )
                        for t in raw
                    ],
                )
            if entry.endswith("_operations.parquet"):
                raw = pq.ParquetFile(io.BytesIO(z.read(entry))).read().to_pylist()
                conn.executemany(
                    "insert into o values (?,?,?,?,?,?,?)",
                    [
                        (
                            group,
                            t["job_id"],
                            t["id"],
                            json.loads(t["payload"])["goal"],
                            ms(t["start_time"]),
                            ms(t["finish_time"]),
                            int(t["outcome"] == "SUCCESS"),
                        )
                        for t in raw
                    ],
                )
            if entry.endswith("_dispatch_events.parquet"):
                raw = pq.ParquetFile(io.BytesIO(z.read(entry))).read().to_pylist()
                conn.executemany(
                    "insert into e values (?,?,?,?)",
                    [
                        (group, t["operation_id"], t["event_type"], ms(t["created_at"]))
                        for t in raw
                    ],
                )
    conn.executescript("""
    create table seq as
      select *,row_number() over(partition by g,k order by beg) as seq,
      lag(end) over(partition by g order by beg) as prev_end from o;
    create table facts as
      with f as (
       select g,k,min(beg) first, min(case when goal='assembly' then end end) asm,max(end) ret,
       max(case when ok=0 then seq else 0 end) fail,
       max(case when seq=1 then p end) first_op
       from seq group by g,k
      )
      select j.g,j.k,j.t0,j.start,j.due,j.end,j.ok,f.first,f.asm,f.ret,f.fail,e.ts,
      row_number() over(partition by j.g order by j.t0) r
      from j join f using(g,k)
      left join e on e.g=f.g and e.p=f.first_op and e.kind='operation_started'
      where j.typ='kit supply';
    """)

    def q(s):
        return conn.execute(s).fetchone()[0]

    assert q("select count(*) from seq where prev_end>beg or end<beg") == 0
    assert q("select count(*) from j") == 1382
    assert q("select count(*) from o") == 4815
    assert q("select count(*) from e") == 19352
    assert q("select count(*) from facts") == 1038
    assert (
        q(
            "select count(*) from facts where first is null or asm is null or ts is null or ok!=(fail=0) or first<t0 or end<ret"
        )
        == 0
    )
    assert (
        q(
            "select count(*) from (select g,t0 from facts group by g,t0 having count(*)>1)"
        )
        == 0
    )
    for offset in (0, 60000):
        assert (
            q(
                f"select count(*) from facts where (start>due+{offset})!=(first>due+{offset}) or (start>due+{offset})!=(ts>due+{offset})"
            )
            == 0
        )
    return conn


def audit(conn):
    raw = list(csv.reader((BASE / "data" / "kits.csv").open()))[1:]
    other = [
        list(map(str, row))
        for row in conn.execute(
            "select g,r,due-t0,start-t0,asm-t0,ret-t0,end-t0,fail from facts order by g,r"
        )
    ]
    assert raw == other
    store = json.loads((BASE / "data" / "summary.json").read_text())
    for grace, case in store["analysis"].items():
        for group, expected in [
            (None, case["all"]),
            ("ok", case["successful"]),
            *case["shifts"].items(),
        ]:
            where = (
                ""
                if not group
                else "where ok=1"
                if group == "ok"
                else "where g=:group_"
            )
            row = conn.execute(
                f"""
            with flags as (
              select ok,fail<>3 and asm<=due+:grace as a, ok and end<=due+:grace as b, fail in (0,4) and asm<=due+:grace as c, ok and ret<=due+:grace as d
              from facts {where}
            )
            select count(*) n,sum(a) a,sum(b) b,sum(c) c,sum(d) d,sum(a and b) both,sum(a and not b) a_only,sum(b and not a) b_only,
              sum(not a and not b) neither,sum(c and not b) c_only,sum(b and not c) b_not_c,sum(not ok) failed,sum(ok and not b) finished_late,sum(d<>b) d_ne_b from flags
            """,
                dict(grace=int(grace), group_=group),
            ).fetchone()
            assert dict(row) == expected, (dict(row), expected)
    print("OK", len(raw), "kit records and 33 comparisons across two reconstructions")


def breakdown(conn):
    def collect(g=None, exclude=False):
        tail = "where g" + ("<>" if exclude else "=") + "?" if g is not None else ""
        return dict(
            conn.execute(
                f"""
        select count(*) n,sum(ok) success,sum(ok and end>due) late,
        sum(ok and end>due and start>due) late_at_start,sum(ok and end>due and first>due) late_at_op,
        sum(ok and end>due and ts>due) late_at_event,
        sum(ok and end>due and start>due+60000) late_at_start_60,
        sum(ok and end>due and first>due+60000) late_at_op_60,
        sum(ok and end>due and ts>due+60000) late_at_event_60,
        sum(not ok and start>due) failures_after_due,sum(not ok and first>due) failures_op_after_due,sum(not ok and first>due+60000) failures_op_60,
        sum(ok and end>due and start<=due and end-start<=due-t0) within_if_no_wait,
        sum(fail in (0,4) and asm>due) station_late,
        sum(fail in (0,4) and asm>due and first>due) station_late_at_op,
        sum(fail in (0,4) and asm<=due and ok=0) station_ok_return_failed
        from facts {tail}
        """,
                [] if g is None else [g],
            ).fetchone()
        )

    shifts = [row[0] for row in conn.execute("select distinct g from facts order by g")]
    out = dict(
        all=collect(),
        shifts={g: collect(g) for g in shifts},
        excluded={g: collect(g, True) for g in shifts},
    )
    # Exploratory interval accounting. Per-request windows overlap. Count request-time only.
    account = conn.execute("""
    with overlaps as (
    select f.g,f.k,f.t0,f.first,j.typ,j.ok as parent_ok,o.ok as op_ok,
      min(f.first,o.end)-max(f.t0,o.beg) as dt
    from facts f join o on (f.g=o.g and f.k<>o.k and o.beg<f.first and o.end>f.t0)
    join j on (j.g=o.g and j.k=o.k)
    where f.ok=1 and f.first>f.due and f.end>f.due
    )
    select typ,op_ok,sum(dt) as duration_ms,count(distinct g||k) as kits from overlaps
    group by typ,op_ok order by typ,op_ok
    """)
    total = conn.execute(
        "select sum(first-t0) from facts where ok=1 and first>due and end>due"
    ).fetchone()[0]
    out["observed_overlap"] = {
        "total_request_ms": total,
        "other_operations": [dict(r) for r in account],
    }
    assert total >= sum(
        x["duration_ms"] for x in out["observed_overlap"]["other_operations"]
    )
    print(out["all"])
    print(out["observed_overlap"])
    (BASE / "data" / "timing.json").write_text(json.dumps(out, indent=2) + "\n")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    conn = sql(p.parse_args().source)
    audit(conn)
    breakdown(conn)
