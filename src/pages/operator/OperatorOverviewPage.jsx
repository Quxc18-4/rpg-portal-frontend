import { useState } from 'react';
import { Link } from 'react-router-dom';
import { operatorApi } from '../../api/services/operator.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../hooks/useAuth';
import { formatDateTime } from '../../utils/date.util';
import DataTable from '../../components/ui/DataTable';
import StatusTag from '../../components/ui/StatusTag';
import OperatorOverviewKpi from './components/OperatorOverviewKpi';
import OperatorAdminPolicyTab from './components/OperatorAdminPolicyTab';

const LOGS_PER_PAGE = 8;

export default function OperatorOverviewPage() {
  const { lang } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  // Audit Log filter & pagination
  const [logFilter, setLogFilter] = useState('ALL');
  const [logPage, setLogPage] = useState(1);

  // Role Assignment state (Admin only)
  const [roleUsername, setRoleUsername] = useState('');
  const [targetRole, setTargetRole] = useState('MODERATOR');
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState(null);

  const {
    data: overview,
    loading: overviewLoading,
    reload: reloadOverview,
  } = useAsyncData(() => operatorApi.getOverview(), []);

  const {
    data: logsData,
    loading: logsLoading,
    reload: reloadLogs,
  } = useAsyncData(() => operatorApi.getAuditLogs({ limit: 80 }), []);

  const {
    data: staffData,
    loading: staffLoading,
    reload: reloadStaff,
  } = useAsyncData(() => operatorApi.getStaff(), [], { immediate: isAdmin });

  const allAuditLogs = Array.isArray(logsData)
    ? logsData
    : Array.isArray(logsData?.items)
    ? logsData.items
    : [];

  const filteredLogs = allAuditLogs.filter((row) => {
    if (logFilter === 'STAFF') return row.actorUsername && row.actorUsername !== 'SYSTEM';
    if (logFilter === 'SYSTEM') return !row.actorUsername || row.actorUsername === 'SYSTEM';
    return true;
  });

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PER_PAGE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const visibleLogs = filteredLogs.slice(
    (safeLogPage - 1) * LOGS_PER_PAGE,
    safeLogPage * LOGS_PER_PAGE
  );

  const staffList = Array.isArray(staffData)
    ? staffData
    : Array.isArray(staffData?.items)
    ? staffData.items
    : [];

  const handleAssignRole = async (e) => {
    e.preventDefault();
    const cleanUser = roleUsername.trim();
    if (!cleanUser) return;

    setRoleSubmitting(true);
    setRoleFeedback(null);
    try {
      await operatorApi.assignRole(cleanUser, { role: targetRole });
      setRoleFeedback({
        ok: true,
        text:
          lang === 'vi'
            ? `Đã cập nhật quyền [${targetRole}] cho ${cleanUser}.`
            : `Updated role [${targetRole}] for ${cleanUser}.`,
      });
      setRoleUsername('');
      reloadStaff();
      reloadLogs();
    } catch (err) {
      setRoleFeedback({
        ok: false,
        text: err?.message || 'ROLE_ASSIGN_FAILED',
      });
    } finally {
      setRoleSubmitting(false);
    }
  };

  const logColumns = [
    {
      key: 'actor',
      header: lang === 'vi' ? 'NHÂN SỰ // THỜI GIAN' : 'OPERATOR // TIME',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">
            {row.actorUsername || 'SYSTEM'}{' '}
            <span className="text-[10px] text-ink-secondary">[{row.actorRole || 'STAFF'}]</span>
          </div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: lang === 'vi' ? 'LỆNH // MỤC TIÊU' : 'COMMAND // TARGET',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <StatusTag label={row.action || 'AUDIT'} variant="amber" />
            <StatusTag
              label={row.status || 'PENDING'}
              variant={
                row.status === 'EXECUTED'
                  ? 'emerald'
                  : row.status === 'FAILED'
                  ? 'crimson'
                  : 'neutral'
              }
            />
          </div>
          {row.targetUsername && (
            <div className="text-[11px] text-ink-primary">
              Target:{' '}
              <Link
                to={`/operator/inspect?username=${encodeURIComponent(row.targetUsername)}`}
                className="font-bold text-accent-emerald underline"
              >
                {row.targetUsername}
              </Link>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'reason',
      header: lang === 'vi' ? 'LÝ DO // THAM SỐ' : 'REASON // PAYLOAD',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="text-ink-primary">{row.reason || '—'}</div>
          {row.payload && Object.keys(row.payload).length > 0 && (
            <div className="break-all text-[10px] text-ink-secondary">
              {JSON.stringify(row.payload)}
            </div>
          )}
        </div>
      ),
    },
  ];

  const staffColumns = [
    {
      key: 'username',
      header: lang === 'vi' ? 'NHÂN SỰ' : 'STAFF MEMBER',
      render: (row) => (
        <Link
          to={`/operator/inspect?username=${encodeURIComponent(row.username)}`}
          className="font-mono text-xs font-bold text-ink-primary underline hover:text-accent-emerald"
        >
          {row.username}
        </Link>
      ),
    },
    {
      key: 'role',
      header: lang === 'vi' ? 'CẤP BẬC' : 'ROLE',
      align: 'right',
      render: (row) => (
        <StatusTag
          label={row.role || 'MODERATOR'}
          variant={row.role === 'ADMIN' ? 'crimson' : 'emerald'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Command Center Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-crimson">
            [OPERATOR OVERVIEW // COMMAND &amp; AUDIT CENTER]
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-ink-secondary">
            <span>{lang === 'vi' ? 'NHÂN SỰ:' : 'OPERATOR:'}</span>
            <strong className="text-ink-primary">{user?.username}</strong>
            <StatusTag label={user?.role || 'MODERATOR'} variant="crimson" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/operator/economy"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{lang === 'vi' ? 'KINH TẾ & RMT >' : 'ECONOMY & RMT >'}]
          </Link>
          <Link
            to="/operator/inspect"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-bold text-ink-primary hover:bg-subheader"
          >
            [{lang === 'vi' ? 'SOI 360° & LỆNH >' : 'INSPECT 360° >'}]
          </Link>
          <button
            type="button"
            onClick={() => {
              reloadOverview();
              reloadLogs();
              if (isAdmin) reloadStaff();
            }}
            className="border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <OperatorOverviewKpi overview={overview} loading={overviewLoading} lang={lang} />

      {/* Main 12-Col Grid: Audit Logs bên trái (7 cột) + Phân quyền & Policy bên phải (5 cột) */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Cột trái: System Audit Logs gọn với phân trang 8 dòng */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [SYSTEM AUDIT LOGS // {lang === 'vi' ? 'NHẬT KÝ THAO TÁC' : 'ACTION LEDGER'}]
            </span>
            <div className="flex items-center gap-1.5">
              <select
                value={logFilter}
                onChange={(e) => {
                  setLogFilter(e.target.value);
                  setLogPage(1);
                }}
                className="border border-border-strong bg-canvas px-2 py-1 text-[11px] font-semibold"
              >
                <option value="ALL">ALL ({allAuditLogs.length})</option>
                <option value="STAFF">STAFF COMMANDS</option>
                <option value="SYSTEM">SYSTEM / BILLING</option>
              </select>
              <button
                type="button"
                onClick={() => reloadLogs()}
                className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-semibold hover:bg-subheader"
              >
                [REFRESH]
              </button>
            </div>
          </div>

          <DataTable
            columns={logColumns}
            rows={visibleLogs}
            rowKey={(row, idx) => row._id || idx}
            loading={logsLoading}
          />

          {/* Phân trang Audit Logs */}
          <div className="flex items-center justify-between border border-border-strong bg-surface px-4 py-2 font-mono text-xs tabular-nums">
            <span className="text-ink-secondary">
              {lang === 'vi' ? 'TỔNG LOG' : 'TOTAL'}:{' '}
              <strong className="text-ink-primary">{filteredLogs.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeLogPage <= 1}
                onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
              >
                {'< TRƯỚC'}
              </button>
              <span className="font-bold text-ink-primary">
                {safeLogPage} / {totalLogPages}
              </span>
              <button
                type="button"
                disabled={safeLogPage >= totalLogPages}
                onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
              >
                {'SAU >'}
              </button>
            </div>
          </div>
        </div>

        {/* Cột phải: Phân quyền nhân sự & Moderator Policy ngay tầm nhìn */}
        <div className="space-y-4 lg:col-span-5">
          {isAdmin ? (
            <>
              <form
                onSubmit={handleAssignRole}
                className="space-y-3 border border-border-strong bg-surface p-4 font-mono text-xs"
              >
                <div className="border-b border-border-subtle pb-2 font-bold uppercase text-ink-primary">
                  [ROLE ASSIGNMENT //{' '}
                  {lang === 'vi' ? 'PHÂN QUYỀN NHÂN SỰ' : 'STAFF PERMISSIONS'}]
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-ink-secondary">
                      {lang === 'vi' ? 'TÊN TÀI KHOẢN MINECRAFT' : 'TARGET USERNAME'}
                    </label>
                    <input
                      type="text"
                      value={roleUsername}
                      onChange={(e) => setRoleUsername(e.target.value)}
                      placeholder="vd: Kuuhaku"
                      className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs text-ink-primary"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-ink-secondary">
                      {lang === 'vi' ? 'CẤP QUYỀN MỚI' : 'ASSIGN ROLE'}
                    </label>
                    <select
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full border border-border-strong bg-canvas px-2.5 py-1.5 text-xs font-bold text-ink-primary"
                    >
                      <option value="USER">USER (GỠ QUYỀN STAFF)</option>
                      <option value="MODERATOR">MODERATOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </div>
                </div>

                {roleFeedback && (
                  <div
                    className={`border p-2 text-[11px] font-bold ${
                      roleFeedback.ok
                        ? 'border-accent-emerald bg-canvas text-accent-emerald'
                        : 'border-accent-crimson bg-canvas text-accent-crimson'
                    }`}
                  >
                    [{roleFeedback.text}]
                  </div>
                )}

                <button
                  type="submit"
                  disabled={roleSubmitting || !roleUsername.trim()}
                  className="w-full border border-border-strong bg-ink-primary py-2 font-bold text-white hover:bg-accent-emerald disabled:opacity-40"
                >
                  {roleSubmitting
                    ? '[UPDATING...]'
                    : lang === 'vi'
                    ? '[CẬP NHẬT QUYỀN HẠN]'
                    : '[ASSIGN ROLE]'}
                </button>
              </form>

              <div className="space-y-2">
                <div className="border border-border-strong bg-surface px-4 py-2 font-mono text-xs font-bold uppercase text-ink-primary">
                  [ACTIVE STAFF // {lang === 'vi' ? 'DANH SÁCH NHÂN SỰ' : 'STAFF ROSTER'}]
                </div>
                <DataTable
                  columns={staffColumns}
                  rows={staffList}
                  rowKey={(row, idx) => row.uuid || row._id || idx}
                  loading={staffLoading}
                />
              </div>

              <OperatorAdminPolicyTab lang={lang} />
            </>
          ) : (
            <div className="border border-border-strong bg-surface p-4 font-mono text-xs text-ink-secondary">
              [MODERATOR ACCESS]:{' '}
              {lang === 'vi'
                ? 'Bạn đang đăng nhập với quyền MODERATOR. Khu vực phân quyền & giới hạn lệnh chỉ hiển thị với ADMIN.'
                : 'Logged in as MODERATOR. Role assignment and policy limits are restricted to ADMIN.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}