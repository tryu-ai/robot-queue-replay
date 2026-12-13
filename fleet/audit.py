"""Independent CSV/SQLite audit. Optionally reconcile every raw simulator report."""

from pathlib import Path
import argparse
import csv
import sqlite3
import json

D = Path(__file__).resolve().parent


def load(db, tab, path, raw=None):
    with (D / path).open() as f:
        reader = csv.DictReader(f)
        names = reader.fieldnames
        assert names and all(x.isidentifier() for x in names)
        types = [
            "TEXT"
            if s in ["policy", "variant", "task_hash", "arrivals", "done"]
            else "INTEGER"
            for s in names
        ]
        db.execute(
            "CREATE TABLE "
            + tab
            + "("
            + ",".join(k + " " + t for k, t in zip(names, types))
            + ")"
        )
        out = []
        for row in reader:
            d = {
                k: int(v) if v and t == "INTEGER" else v
                for (k, t), v in zip(zip(names, types), row.values())
            }
            if tab != "v":
                a = list(map(int, d["arrivals"].split()))
                c = list(map(int, d["done"].split()))
                assert len(a) == 15 and len(c) == 30 and min(a + c) >= 0
                assert (
                    sum(c[:15]) == d["by15"]
                    and sum(c) == d["by30"]
                    and sum(a) == d["offered"]
                )
                assert all(sum(c[:i]) <= sum(a[:i]) for i in range(1, 31))
                if raw:
                    name = "-".join(
                        str(d[k])
                        for k in ["seed", "rate", "policy", "robots", "variant"]
                    )
                    z = json.loads((raw / (name + ".json")).read_text())
                    assert (
                        z["scenario"] == name
                        and z["ticks"] == 36000
                        and len(z["robots"]) == d["robots"]
                    )
                    assert [r["arrived"] for r in z["periods"]] == a + 15 * [0]
                    assert [r["done"] for r in z["periods"]] == c
                    for k, v in [
                        ("created", "offered"),
                        ("done", "by30"),
                        ("waiting_for_robot", "waiting"),
                        ("in_progress", "active"),
                        ("rejected", "rejected"),
                    ]:
                        assert z["jobs"][k] == d[v]
                    assert (
                        len(z["collisions"]) == d["overlaps"]
                        and len(z["deadlocks"]) == d["cycles"]
                    )
                    assert (
                        sum(r["ended_time"] is None for r in z["deadlocks"])
                        == d["open_cycles"]
                    )
                    if tab == "b":
                        assert (z.get("keep_clear") or {}).get("trips", 0) == d[
                            "relocations"
                        ]
            out.append(tuple(d.values()))
        db.executemany(
            "INSERT INTO " + tab + " VALUES(" + ",".join("?" for k in names) + ")", out
        )
        key = "seed,rate,robots,policy" + (",variant" if tab != "v" else "")
        db.execute("CREATE UNIQUE INDEX " + tab + "k ON " + tab + " (" + key + ")")
        return len(out)


def main(runs, wait):
    db = sqlite3.connect(":memory:")
    assert load(db, "a", "runs.csv", runs) == 2688
    assert load(db, "b", "waiting.csv", wait) == 1920
    assert load(db, "v", "visits.csv") == 640

    def one(q):
        return db.execute(q).fetchone()

    db.execute(
        "CREATE VIEW allruns AS SELECT * FROM a UNION ALL SELECT "
        + ",".join(r[1] for r in db.execute("PRAGMA table_info(a)"))
        + " FROM b"
    )
    assert (
        one("""SELECT count(*),count(DISTINCT task_hash),
        sum(offered!=by30+waiting+active+rejected),sum(rejected),sum(overlaps) FROM allruns""")
        == (4608, 416, 0, 0, 0)
    )
    assert one("""SELECT count(*) FROM (SELECT seed,rate FROM allruns GROUP BY seed,rate
        HAVING count(distinct task_hash)!=1 OR count(distinct arrivals)!=1)""") == (0,)
    db.execute("""CREATE VIEW match AS SELECT l.seed/100 blk,l.seed,l.policy,l.variant x,r.variant y,
        l.robots a,r.robots b,l.rate,l.by15 AS early,r.by15-l.by15 d15,l.by30 left_jobs,
        r.by30 right_jobs, r.by30-l.by30 delta,l.done!=r.done changed,l.offered n,l.cycles lc,r.cycles rc
        FROM allruns l JOIN allruns r USING(task_hash,policy)
        WHERE (l.robots=12 AND r.robots=16) OR (l.robots=r.robots AND l.variant!=r.variant)""")

    def agg(filters):
        return one(
            """SELECT count(*),avg(d15),avg(delta),sum(delta>0),sum(delta<0),
                   sum(left_jobs=n),sum(right_jobs=n) FROM match WHERE rate=300 AND """
            + filters
        )

    fleet = "a=12 AND b=16 AND x='main' AND y='main'"
    assert agg(fleet + " AND policy='traffic'") == (64, -0.140625, -3.625, 1, 61, 0, 0)
    assert agg(fleet + " AND policy='baseline'")[2:5] == (-12.484375, 18, 46)
    for blk, avg, behind in [(1, -9.59375, 20), (2, -15.375, 26)]:
        t = agg(fleet + " AND policy='baseline' AND blk=" + str(blk))
        assert t[2] == avg and t[4] == behind
    for var, mean in [
        ("drop1", -3.578125),
        ("drop2", -3.59375),
        ("drop3", -3.609375),
        ("quiet", -4),
    ]:
        alt = "quiet" if var == "quiet" else "main"
        assert (
            agg(f"a=12 AND b=16 AND x='{var}' AND y='{alt}' AND policy='traffic'")[2]
            == mean
        )
    for blk, result in [
        (3, (32, -1.125, 5.3125, 29, 3, 0, 19)),
        (4, (32, -0.15625, 5.8125, 30, 2, 0, 23)),
    ]:
        assert (
            agg(
                "a=b AND a=12 AND x='unused' AND y='assigned' AND policy='traffic' AND blk="
                + str(blk)
            )
            == result
        )
    counts = one("""SELECT count(*),sum(changed),sum(delta!=0),sum(snapshots>0),sum(changed AND snapshots=0),sum(snapshots>0 AND m.policy!='traffic')
        FROM match m JOIN v ON m.seed=v.seed AND m.rate=v.rate AND m.a=v.robots AND m.policy=v.policy
        WHERE a=b AND x='original' AND y='unused'""")
    assert counts == (640, 34, 26, 37, 0, 0), counts
    print(
        "Checked 4,608 runs, 416 workloads, fleet comparisons and 640 layout controls."
    )
    if runs and wait:
        print("Reconciled 4,608 external simulator reports.")
    db.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--runs", type=Path)
    ap.add_argument("--wait", type=Path)
    opt = ap.parse_args()
    main(opt.runs, opt.wait)
