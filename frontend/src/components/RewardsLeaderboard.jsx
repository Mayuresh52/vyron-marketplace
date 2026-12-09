
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorText } from "../api";
import RankBadge from "./RankBadge";

const PLACE = [
  {
    label: "1",
    medal: "🥇",
    style: "border-yellow-400/30 bg-yellow-400/10",
    number: "bg-yellow-400 text-yellow-950",
  },
  {
    label: "2",
    medal: "🥈",
    style: "border-slate-300/30 bg-slate-300/10",
    number: "bg-slate-300 text-slate-900",
  },
  {
    label: "3",
    medal: "🥉",
    style: "border-amber-600/30 bg-amber-600/10",
    number: "bg-amber-600 text-white",
  },
];

const formatCP = (value) =>
  Number(value || 0).toLocaleString("en-IN");

function getProgress(earned, ladder) {
  const nextRank = ladder.find((rank) => earned < rank.cp_required);

  if (!nextRank) {
    return {
      nextRank: null,
      remaining: 0,
      percentage: 100,
    };
  }

  const previousRank = [...ladder]
    .reverse()
    .find((rank) => earned >= rank.cp_required);

  const startingCP = previousRank?.cp_required || 0;
  const range = nextRank.cp_required - startingCP;
  const progress = earned - startingCP;

  return {
    nextRank,
    remaining: nextRank.cp_required - earned,
    percentage: Math.min(
      100,
      Math.max(0, (progress / range) * 100)
    ),
  };
}

export default function RewardsLeaderboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    api("/loyalty/lists/?group=leaderboard")
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-6 rounded-2xl border border-slate-700/80 bg-slate-800/50 p-4 shadow-sm sm:p-6">

      {/* SECTION HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🏆</span>
            <h2 className="text-xl font-bold text-slate-100">
              Member Rankings & Achievements
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-400">
            Celebrate your members' progress. Ranks are based on total CP
            earned, and spending CP never reduces a member's rank.
          </p>
        </div>

        {data && (
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
            {data.results.length} ranked members
          </span>
        )}
      </div>

      {/* ERROR AND LOADING */}
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {!error && data === null && (
        <div className="skeleton h-40 rounded-xl" />
      )}

      {data && (
        <>
          {/* RANK PROGRESSION */}
          <div className="space-y-3">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Rank progression
              </h3>
              <p className="text-xs text-slate-400">
                Seven milestones your members can unlock.
              </p>
            </div>

            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
              {data.ladder.map((rank, index) => (
                <li
                  key={rank.key}
                  className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/40 p-3 text-center transition duration-200 hover:-translate-y-1 hover:border-emerald-500/40 hover:bg-slate-900/80"
                >
                  <div className="transition duration-200 group-hover:scale-110">
                    <RankBadge
                      rank={rank.key}
                      size={56}
                      name={rank.name}
                    />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-100">
                      {rank.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatCP(rank.cp_required)} CP
                    </p>
                  </div>

                  <span className="text-[10px] font-medium text-slate-500">
                    LEVEL {index + 1}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* LEADERBOARD */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  Top members leaderboard
                </h3>
                <p className="text-xs text-slate-400">
                  Members ranked by their lifetime CP earned.
                </p>
              </div>

              <span className="text-xs text-slate-500">
                Highest CP first
              </span>
            </div>

            {data.results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-4 py-10 text-center">
                <div className="mb-3 text-3xl">🏆</div>
                <p className="font-medium text-slate-200">
                  Your leaderboard is waiting!
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Members will appear here as they earn CP through check-ins
                  and plan bonuses.
                </p>
              </div>
            ) : (
              <ol className="space-y-2">
                {data.results.map((row, index) => {
                  const place = PLACE[index];
                  const progress = getProgress(
                    row.earned,
                    data.ladder
                  );

                  return (
                    <li
                      key={row.member}
                      className={`rounded-xl border p-3 transition duration-200 hover:border-emerald-500/30 sm:p-4 ${
                        place
                          ? place.style
                          : "border-slate-700/80 bg-slate-900/30"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* POSITION */}
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                            place
                              ? place.number
                              : "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {index + 1}
                        </span>

                        {/* RANK BADGE */}
                        {row.rank ? (
                          <RankBadge
                            rank={row.rank.key}
                            size={38}
                            name={row.rank.name}
                          />
                        ) : (
                          <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-slate-800 text-lg">
                            🌱
                          </div>
                        )}

                        {/* MEMBER DETAILS */}
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/members/${row.member}`}
                            className="block truncate font-semibold text-slate-100 transition hover:text-emerald-400"
                          >
                            {row.full_name}
                          </Link>

                          <p className="mt-0.5 text-xs text-slate-400">
                            {row.rank
                              ? row.rank.name
                              : "Beginner · No rank yet"}
                          </p>
                        </div>

                        {/* CP TOTAL */}
                        <div className="shrink-0 text-right">
                          {place && (
                            <p className="mb-0.5 text-xs">
                              {place.medal}
                            </p>
                          )}

                          <p className="text-base font-bold text-emerald-400">
                            {formatCP(row.earned)} CP
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Total earned
                          </p>
                        </div>
                      </div>

                      {/* NEXT RANK PROGRESS */}
                      <div className="ml-12 mt-3">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-xs">
                          {progress.nextRank ? (
                            <>
                              <span className="text-slate-400">
                                Next:{" "}
                                <span className="font-medium text-slate-200">
                                  {progress.nextRank.name}
                                </span>
                              </span>

                              <span className="font-medium text-emerald-400">
                                {formatCP(progress.remaining)} CP to go
                              </span>
                            </>
                          ) : (
                            <span className="font-medium text-emerald-400">
                              ✨ Highest rank achieved
                            </span>
                          )}
                        </div>

                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-slate-700/80"
                          role="progressbar"
                          aria-valuenow={Math.round(progress.percentage)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Progress to next rank for ${row.full_name}`}
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                            style={{
                              width: `${progress.percentage}%`,
                            }}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </>
      )}
    </section>
  );
}
