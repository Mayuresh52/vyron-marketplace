import { useCallback, useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api, errorText } from "../api";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// A section whose header opens and closes it. The choice is remembered in the browser.
function Section({ id, title, description, action, children }) {
  const storageKey = `gym-staff-${id}-open`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(storageKey) !== "0";
    } catch {
      return true;
    }
  });

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {
      // Storage can be blocked; the section still works, it just forgets.
    }
  }

  return (
    <section>
      <div className="flex items-stretch gap-3">
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-700 px-5 py-4 text-left transition-colors duration-150 hover:bg-slate-800"
          >
            <span className="min-w-0">
              <span className="block text-lg font-semibold text-slate-100">{title}</span>
              {description && (
                <span className="mt-0.5 block text-sm font-normal text-slate-400">
                  {description}
                </span>
              )}
            </span>
            <ChevronDown
              size={20}
              className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        </h2>
        {action}
      </div>
      {open && <div className="mt-4">{children}</div>}
    </section>
  );
}

export default function Staff() {
  const [staff, setStaff] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("receptionist");
  const [newName, setNewName] = useState("");
  const [newLogin, setNewLogin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("receptionist");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [staffData, invitationData] = await Promise.all([
        api("/staff/members/"),
        api("/staff/invitations/"),
      ]);

      setStaff(staffData);
      setInvitations(invitationData);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function inviteStaff(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      await api("/staff/invitations/", {
        method: "POST",
        body: { email, role },
      });

      setEmail("");
      setRole("receptionist");
      setSuccess("Invitation sent successfully.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSubmitting(false);
    }
  }
  async function createStaff(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await api("/staff/create/", {
        method: "POST",
        body: {
          full_name: newName.trim(),
          email: newLogin.trim(),
          password: newPassword,
          role: newRole,
        },
      });
      setNewName("");
      setNewLogin("");
      setNewPassword("");
      setNewRole("receptionist");
      setSuccess("Staff account created. Share the login ID and password with them.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function resetPassword(memberId) {
    const password = window.prompt("Type a new password for this staff member:");
    if (!password) return;
    setActionId(memberId);
    setError("");
    setSuccess("");
    try {
      await api(`/staff/members/${memberId}/reset-password/`, {
        method: "POST",
        body: { password },
      });
      setSuccess("Password changed. Tell the staff member the new password.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionId(null);
    }
  }
  async function updateRole(memberId, newRole) {
    setActionId(memberId);
    setError("");
    setSuccess("");

    try {
      await api(`/staff/members/${memberId}/`, {
        method: "PATCH",
        body: { role: newRole },
      });

      setSuccess("Staff role updated successfully.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionId(null);
    }
  }

  async function deactivateStaff(memberId) {
    if (!window.confirm("Are you sure you want to deactivate this staff member?")) {
      return;
    }

    setActionId(memberId);
    setError("");
    setSuccess("");

    try {
      await api(`/staff/members/${memberId}/`, {
        method: "DELETE",
      });

      setSuccess("Staff member deactivated successfully.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionId(null);
    }
  }

  async function revokeInvitation(invitationId) {
    if (!window.confirm("Are you sure you want to revoke this invitation?")) {
      return;
    }

    setActionId(invitationId);
    setError("");
    setSuccess("");

    try {
      await api(`/staff/invitations/${invitationId}/`, {
        method: "DELETE",
      });

      setSuccess("Invitation revoked successfully.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setActionId(null);
    }
  }

  const pendingInvitations = invitations.filter(
    (invitation) =>
      !invitation.accepted_at &&
      new Date(invitation.expires_at) > new Date()
  );

  const expiredInvitations = invitations.filter(
    (invitation) =>
      !invitation.accepted_at &&
      new Date(invitation.expires_at) <= new Date()
  );

  const acceptedInvitations = invitations.filter(
    (invitation) => invitation.accepted_at
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Staff Management</h1>
        <p className="mt-1 text-sm text-slate-400">
          Invite and manage your gym's receptionists and trainers.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {success}
        </div>
      )}
      {/* Create staff directly */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-lg font-semibold">Create staff login</h2>
        <p className="mt-1 text-sm text-slate-400">
          Choose a login ID (it must look like an email, e.g. reception1@yourgym.com, but it
          does not need to be a real inbox) and a password.
        </p>
        <form onSubmit={createStaff} className="mt-5 grid gap-4 md:grid-cols-4">
          <input required placeholder="Full name" value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm" />
          <input required type="email" placeholder="Login ID" value={newLogin}
            onChange={(e) => setNewLogin(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm" />
          <input required type="text" placeholder="Password" value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm" />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm">
            <option value="receptionist">Receptionist</option>
            <option value="trainer">Trainer</option>
          </select>
          <button type="submit" disabled={submitting}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 md:col-span-4">
            {submitting ? "Creating..." : "Create staff account"}
          </button>
        </form>
      </section>
      {/* Invite staff */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-lg font-semibold">Invite staff member</h2>
        <p className="mt-1 text-sm text-slate-400">
          An invitation email will be sent with an acceptance link.
        </p>

        <form onSubmit={inviteStaff} className="mt-5 grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="staff@example.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Staff role
            </label>
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            >
              <option value="receptionist">Receptionist</option>
              <option value="trainer">Trainer</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Sending..." : "Send invitation"}
            </button>
          </div>
        </form>
      </section>

      {/* Staff members */}
      <Section
        id="members"
        title="Staff members"
        description="Manage staff roles and access."
        action={
          <button
            onClick={loadData}
            disabled={loading}
            className="shrink-0 rounded-xl border border-slate-700 px-4 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
          >
            Refresh
          </button>
        }
      >
        {loading ? (
          <p className="py-8 text-center text-slate-400">Loading staff...</p>
        ) : staff.length === 0 ? (
          <div className="rounded-xl border border-slate-800 p-8 text-center text-slate-400">
            No staff members yet. Send your first invitation above.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-800/70 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Staff member</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">
                {staff.map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-100">
                        {member.full_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {member.email}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-slate-300">
                      {member.phone || "—"}
                    </td>

                    <td className="px-4 py-4">
                      <select
                        value={member.role}
                        disabled={!member.is_active || actionId === member.id}
                        onChange={(event) =>
                          updateRole(member.id, event.target.value)
                        }
                        className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-sm disabled:opacity-50"
                      >
                        <option value="receptionist">Receptionist</option>
                        <option value="trainer">Trainer</option>
                      </select>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          member.is_active
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-slate-700 text-slate-400"
                        }`}
                      >
                        {member.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      {member.is_active && (
                        <button
                          onClick={() => resetPassword(member.id)}
                          disabled={actionId === member.id}
                          className="mr-4 text-sm text-slate-300 hover:text-white disabled:opacity-50"
                        >
                          Reset password
                        </button>
                      )}
                      {member.is_active ? (
                        <button
                          onClick={() => deactivateStaff(member.id)}
                          disabled={actionId === member.id}
                          className="text-sm text-red-400 hover:text-red-300 disabled:opacity-50"
                        >
                          {actionId === member.id ? "Working..." : "Deactivate"}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">
                          Deactivated
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* Invitations */}
      <Section
        id="invitations"
        title="Invitations"
        description="Track pending, accepted, and expired invitations."
      >
        {loading ? (
          <p className="py-6 text-center text-slate-400">
            Loading invitations...
          </p>
        ) : invitations.length === 0 ? (
          <div className="rounded-xl border border-slate-800 p-6 text-center text-slate-400">
            No invitations have been created.
          </div>
        ) : (
          <div className="space-y-3">
            {invitations.map((invitation) => {
              const isAccepted = Boolean(invitation.accepted_at);
              const isExpired =
                !isAccepted &&
                new Date(invitation.expires_at) <= new Date();

              return (
                <div
                  key={invitation.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium text-slate-100">
                      {invitation.email}
                    </p>
                    <p className="mt-1 text-xs capitalize text-slate-400">
                      {invitation.role}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Expires: {formatDate(invitation.expires_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        isAccepted
                          ? "bg-emerald-500/10 text-emerald-400"
                          : isExpired
                            ? "bg-amber-500/10 text-amber-400"
                            : "bg-blue-500/10 text-blue-400"
                      }`}
                    >
                      {isAccepted
                        ? "Accepted"
                        : isExpired
                          ? "Expired"
                          : "Pending"}
                    </span>

                    {!isAccepted && (
                      <button
                        onClick={() => revokeInvitation(invitation.id)}
                        disabled={actionId === invitation.id}
                        className="text-sm text-red-400 hover:text-red-300 disabled:opacity-50"
                      >
                        {actionId === invitation.id ? "Working..." : "Revoke"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && invitations.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            {pendingInvitations.length} pending · {acceptedInvitations.length} accepted · {expiredInvitations.length} expired
          </p>
        )}
      </Section>
    </div>
  );
}