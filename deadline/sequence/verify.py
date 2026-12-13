"""Independent SQL reconstruction from the original Parquet, no import of replay.py.
The prefix sum drops accumulated savings above any previous time constraint.
"""

import argparse
import csv
import hashlib
import io
import sqlite3
from pathlib import Path
from zipfile import ZipFile

import pyarrow as pa
import pyarrow.parquet as pq

D = Path(__file__).resolve().parent


def ingest(cx, archive):
    assert (
        hashlib.sha256(archive.read_bytes()).hexdigest()
        == "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb"
    )
    with ZipFile(archive) as z:
        for table, selection in {
            "jobs": "id created_at release_date due_date start_time finish_time outcome payload",
            "operations": "job_id created_at start_time finish_time",
        }.items():
            names = selection.split()
            cx.execute(
                "create table " + table + " (shift text, " + ",".join(names) + ")"
            )
            for name in z.namelist():
                if not name.endswith("_" + table + ".parquet"):
                    continue
                batch = pq.read_table(io.BytesIO(z.read(name)), columns=names)
                vectors = [[name.split("/")[1]] * len(batch)]
                for key in names:
                    col = batch[key]
                    if pa.types.is_timestamp(col.type):
                        assert col.type.unit == "us"
                        micros = col.cast(pa.int64()).to_pylist()
                        assert all(v is None or v % 1000 == 0 for v in micros)
                        vectors.append(
                            [v // 1000 if v is not None else None for v in micros]
                        )
                    else:
                        vectors.append(col.to_pylist())
                cx.executemany(
                    "insert into "
                    + table
                    + " values("
                    + ",".join("?" * len(vectors))
                    + ")",
                    zip(*vectors, strict=True),
                )
    cx.executescript("""
    create table x as with ordered as
    (select j.shift, j.id, j.created_at jc, o.created_at oc, j.release_date r, j.due_date d,
     j.start_time js, j.finish_time jf, o.start_time t, o.finish_time v,
     j.outcome='SUCCESS' ok, json_extract(j.payload,'$.job_type') label,
     row_number() over (partition by j.shift,j.id order by o.start_time) i,
     min(o.start_time) over (partition by j.shift,j.id) first_t,
     max(o.finish_time) over (partition by j.shift,j.id) last_v
     from operations o join jobs j on o.shift=j.shift and o.job_id=j.id),
    meta as (select *,
     dense_rank() over (partition by shift order by first_t) seq,
     dense_rank() over (partition by shift order by r nulls last) kit,
     min(min(t,jc,coalesce(r,jc))) over(partition by shift) z from ordered)
    select shift,seq,case label when 'kit supply' then 'K' when 'charging' then 'C'
     when 'empty_box_refill' then 'R' end kind,i,case when d is null then 0 else kit end k,ok,
     t-z b,v-t dur,max(oc,jc,coalesce(r,jc))-z f,coalesce(d-z,0) dd,coalesce(r-z,0) released,
     case when d is null then 0 else jf-last_v end tail, first_t-z first_t,js-z jobt,jf-z done
     from meta;
    """)
    with (D / "operations.csv").open() as f:
        records = list(csv.reader(f))[1:]
    independent = cx.execute(
        "select shift,seq,kind,i,k,ok,b,dur,f,dd,released,tail from x order by shift,b"
    ).fetchall()
    assert len(records) == 4815 and records == [list(map(str, r)) for r in independent]


SQL = """
with s as (
 select x.*,case when kind='K' and ok and (:part=0 or i=:part) then dur*:rate else 0 end saved,
 case when i=1 and (seq=1 or :mode='anchored' or (:mode='carry' and kind<>'K')) then 0 else (b-f)*100 end cap
 from x),
a as (select *,sum(saved) over(partition by shift order by b) total from s),
c as (select *,total-max(max(0,total-saved-cap)) over(partition by shift order by b) gain from a)
select shift,k,ok,done,dd,first_t,jobt,
 max(case when i=1 then gain-saved end),max(case when i=4 then gain end)
 from c where kind='K' group by shift,k order by shift,k;
"""


def check(cx):
    count = 0
    with (D / "cuts.csv").open() as f:
        comparisons = list(csv.DictReader(f))
    with (D / "shifts.csv").open() as f:
        shifts = {r["shift"]: r for r in csv.DictReader(f)}
    assert len(comparisons) == 30 and len(shifts) == 9
    for test in comparisons:
        mode, rate, step = test["mode"], int(test["cut"]), int(test["step"])
        result = cx.execute(SQL, dict(part=step, rate=rate, mode=mode)).fetchall()
        assert len(result) == 1038
        vals = dict.fromkeys(list(test)[3:], 0)
        split = dict.fromkeys(shifts, 0)
        for label, k, ok, end, due, first, jobt, prev, delta in result:
            count += 1
            hit = ok and end > due and (end - due) * 100 <= delta
            assert delta >= prev >= 0 and (not hit or first * 100 - prev <= due * 100)
            vals["n"] += 1
            vals["late"] += ok and end > due
            vals["late_start"] += ok and first > due
            vals["gained"] += hit
            vals["from_late_start"] += hit and first > due
            vals["ontime"] += ok and (end - due) * 100 <= delta
            vals["earlier"] += prev > 0
            split[label] += hit
            if mode == "anchored" and step == 0 and rate in (20, 50):
                whole = ok and end > due and (end - due) * 100 <= (end - jobt) * rate
                if hit != whole:
                    print("Difference vs whole job", label, k, rate)
        assert vals == {key: int(test[key]) for key in vals}, (test, vals)
        if rate == 20 and step == 0:
            assert split == {key: int(shifts[key][mode]) for key in shifts}
    print(
        "SQL matched all 4,815 operation rows,",
        count,
        "job calculations and all scenario aggregates.",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    db = sqlite3.connect(":memory:")
    ingest(db, parser.parse_args().archive)
    check(db)
