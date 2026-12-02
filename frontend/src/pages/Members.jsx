import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, errorText } from "../api";

const PAGE_SIZE = 25;

function StatusBadge({ active }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs ${
        active ? "bg-emerald-500/20 text-emerald-400" : "bg-slate-700 text-slate-400"
      }`}
    >
      {active ? "Active" : "Deactivated"}
    </span>
  );
}

export default function Members() {
  const location = useLocation();
  const navigate = useNavigate();

  // A success message passed from the "new member" page.
  const [notice] = useState(location.state?.notice ?? "");
  useEffect(() => {
    if (location.state?.notice) {
      navigate(location.pathname, { replace: true, state: null }); // show it once
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("true");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  // Wait until the person stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false; // ignore answers that arrive after a newer search
    setLoading(true);
    const params = new URLSearchParams({ page });
    if (query) params.set("search", query);
    if (status) params.set("is_active", status);

    api(`/members/?${params}`)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 404 && page > 1) setPage(1); // the page no longer exists
        else setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, status, page, reload]);

  async function setActive(member, active) {
    if (!active && !window.confirm(`Deactivate ${member.full_name}? Their history is kept.`)) {
      return;
    }
    setError("");
    try {
      await api(`/members/${member.id}/`, { method: "PATCH", body: { is_active: active } });
      setReload((n) => n + 1);
    } catch (err) {
      setError(errorText(err));
    }
  }

  const members = data?.results ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-emerald-400">Members</h1>
        <Link
          to="/members/new"
          className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400"
        >
          New member
        </Link>
      </div>

      {notice && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-400">{notice}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, phone or email"
          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-slate-100"
        >
          <option value="true">Active</option>
          <option value="false">Deactivated</option>
          <option value="">All</option>
        </select>
      </div>

      {data === null && loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : members.length === 0 ? (
        <p className="text-slate-400">
          {query ? "No members match your search." : "No members here yet."}
        </p>
      ) : (
        <>
          {/* Desktop: table */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="text-slate-400">
              <tr>
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Phone</th>
                <th className="pb-2 font-medium">Email</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {members.map((member) => (
                <tr key={member.id}>
                 <td className="py-3 font-medium">
  <Link to={`/members/${member.id}`} className="hover:text-emerald-400 hover:underline">
    {member.full_name}
  </Link>
</td>
                  <td className="py-3">{member.phone}</td>
                  <td className="py-3 text-slate-400">{member.email || "—"}</td>
                  <td className="py-3">
                    <StatusBadge active={member.is_active} />
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => setActive(member, !member.is_active)}
                      className="rounded-lg border border-slate-600 px-3 py-1 hover:bg-slate-800"
                    >
                      {member.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phone: cards */}
          <ul className="space-y-3 md:hidden">
            {members.map((member) => (
              <li key={member.id} className="rounded-2xl bg-slate-800/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
<Link to={`/members/${member.id}`} className="font-semibold hover:text-emerald-400">
  {member.full_name}
</Link>
                    <p className="text-sm text-slate-400">{member.phone}</p>
                    {member.email && <p className="text-sm text-slate-500">{member.email}</p>}
                  </div>
                  <StatusBadge active={member.is_active} />
                </div>
                <button
                  onClick={() => setActive(member, !member.is_active)}
                  className="mt-3 rounded-lg border border-slate-600 px-3 py-1 text-sm"
                >
                  {member.is_active ? "Deactivate" : "Reactivate"}
                </button>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between text-sm text-slate-400">
            <span>
              {data.count} member{data.count === 1 ? "" : "s"} · page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={!data.previous}
                onClick={() => setPage(page - 1)}
                className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={!data.next}
                onClick={() => setPage(page + 1)}
                className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}