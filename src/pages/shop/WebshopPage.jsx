import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shopApi } from '../../api/services/shop.api';
import { marketApi } from '../../api/services/market.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import StatusTag from '../../components/ui/StatusTag';
import DataTable from '../../components/ui/DataTable';
import SamplePaymentQrModal from './components/SamplePaymentQrModal';

function formatVnd(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} VNĐ`;
}

function translateShopError(err, lang) {
  const code = err?.response?.data?.message || err?.message || '';
  const upper = String(code).toUpperCase();

  if (upper.includes('VIP_PURCHASE_PENDING_IN_PROGRESS')) {
    return lang === 'vi'
      ? 'Bạn đang có một lệnh mua VIP bằng Vàng chờ server game trừ tiền. Vui lòng đợi vài giây.'
      : 'A Gold VIP purchase action is already queued in-game. Please wait a few seconds.';
  }
  if (upper.includes('SHOP_MAX_SLOTS_REACHED')) {
    return lang === 'vi'
      ? 'Tài khoản của bạn đã đạt giới hạn tối đa 10 Slot nhân vật.'
      : 'Your account has already reached the maximum of 10 character slots.';
  }
  if (upper.includes('SHOP_INVALID_PACKAGE')) {
    return lang === 'vi' ? 'Gói vật phẩm không hợp lệ.' : 'Invalid shop package.';
  }
  return code || 'ERROR';
}

export default function WebshopPage() {
  const { user, isAuthenticated } = useAuth();
  const { lang } = useLanguage();

  const [quantities, setQuantities] = useState({});
  const [creatingPkgId, setCreatingPkgId] = useState('');
  const [buyingGoldVip, setBuyingGoldVip] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', text }
  const [activeQrOrder, setActiveQrOrder] = useState(null);
  const [adminStatusFilter, setAdminStatusFilter] = useState('PENDING');

  const isAdmin = user?.role === 'ADMIN';

  const {
    data: packagesData,
    loading: packagesLoading,
    error: packagesError,
  } = useAsyncData(() => shopApi.getPackages(), []);

  const { data: vipAccess, reload: reloadVipAccess } = useAsyncData(
    () => marketApi.getNpcLookupAccess(),
    [user?.uuid],
    { immediate: isAuthenticated }
  );

  const {
    data: myOrdersData,
    loading: myOrdersLoading,
    reload: reloadMyOrders,
  } = useAsyncData(() => shopApi.getMyOrders(), [user?.uuid], {
    immediate: isAuthenticated,
  });

  const {
    data: adminOrdersData,
    loading: adminOrdersLoading,
    reload: reloadAdminOrders,
  } = useAsyncData(
    () =>
      shopApi.getAllOrdersAdmin({
        status: adminStatusFilter || undefined,
        limit: 50,
      }),
    [isAdmin, adminStatusFilter],
    { immediate: isAdmin }
  );

  const packages = Array.isArray(packagesData) ? packagesData : [];
  const myOrders = Array.isArray(myOrdersData) ? myOrdersData : [];
  const adminOrders = Array.isArray(adminOrdersData) ? adminOrdersData : [];

  const getQtyForPkg = (pkg) => {
    if (pkg.type !== 'ITEM') return 1;
    return Math.min(20, Math.max(1, Number(quantities[pkg.id]) || 1));
  };

  const handleCreateOrder = async (pkg) => {
    if (!isAuthenticated || creatingPkgId) return;
    setCreatingPkgId(pkg.id);
    setFeedback(null);

    try {
      const qty = getQtyForPkg(pkg);
      const res = await shopApi.createOrder({
        packageId: pkg.id,
        quantity: qty,
      });
      const created = res?.data ?? res;
      setActiveQrOrder(created);
      await reloadMyOrders();
      if (isAdmin) await reloadAdminOrders();
    } catch (err) {
      setFeedback({ type: 'error', text: translateShopError(err, lang) });
    } finally {
      setCreatingPkgId('');
    }
  };

  const handlePurchaseVipWithGold = async () => {
    if (!isAuthenticated || buyingGoldVip) return;
    setBuyingGoldVip(true);
    setFeedback(null);

    try {
      const res = await shopApi.purchaseVipWithGold();
      const payload = res?.data ?? res;
      setFeedback({
        type: 'success',
        text:
          lang === 'vi'
            ? `Đã gửi lệnh trừ ${payload.goldCost} Vàng trong game để kích hoạt VIP ${payload.durationDays} ngày (ID: ${payload.actionId}). Vào game để nhận hiệu lực ngay.`
            : `Queued in-game deduction of ${payload.goldCost} Gold for ${payload.durationDays}-day VIP (Action: ${payload.actionId}).`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: translateShopError(err, lang) });
    } finally {
      setBuyingGoldVip(false);
    }
  };

  const handleOrderUpdated = async (updatedOrder) => {
    await Promise.all([
      reloadMyOrders(),
      reloadVipAccess(),
      isAdmin ? reloadAdminOrders() : Promise.resolve(),
    ]);
    if (updatedOrder && activeQrOrder?.orderCode === updatedOrder.orderCode) {
      setActiveQrOrder(updatedOrder);
    }
  };

  const myOrderColumns = [
    {
      key: 'orderCode',
      header: lang === 'vi' ? 'MÃ ĐƠN // THỜI GIAN' : 'ORDER CODE // TIME',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs tabular-nums">
          <div className="font-bold text-ink-primary">{row.orderCode}</div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'packageName',
      header: lang === 'vi' ? 'GÓI VẬT PHẨM' : 'PACKAGE',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-sans text-sm font-bold text-ink-primary">{row.packageName}</div>
          <div className="text-[11px] text-ink-secondary">
            {row.packageId} &times; {row.quantity || 1}
          </div>
        </div>
      ),
    },
    {
      key: 'amountVnd',
      align: 'right',
      header: lang === 'vi' ? 'SỐ TIỀN' : 'AMOUNT',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums">
          {formatVnd(row.amountVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs">
            <StatusTag
              label={isPaid ? 'PAID' : 'PENDING'}
              variant={isPaid ? 'emerald' : 'amber'}
            />
            {isPaid && row.paidAt && (
              <span className="text-[10px] text-ink-secondary">
                {formatDateTime(row.paidAt, lang)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'action',
      align: 'right',
      header: lang === 'vi' ? 'THANH TOÁN' : 'ACTION',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        return (
          <button
            type="button"
            onClick={() => setActiveQrOrder(row)}
            className={`border border-border-strong px-2.5 py-1 font-mono text-[11px] font-bold ${
              isPaid
                ? 'bg-canvas text-ink-primary hover:bg-subheader'
                : 'bg-accent-emerald text-white hover:bg-ink-primary'
            }`}
          >
            {isPaid
              ? lang === 'vi'
                ? '[HÓA ĐƠN]'
                : '[RECEIPT]'
              : lang === 'vi'
              ? '[MÃ QR]'
              : '[PAY QR]'}
          </button>
        );
      },
    },
  ];

  const adminOrderColumns = [
    {
      key: 'orderCode',
      header: lang === 'vi' ? 'MÃ ĐƠN // NGƯỜI MUA' : 'ORDER // PLAYER',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-xs">
          <div className="font-bold text-ink-primary">{row.orderCode}</div>
          <div className="text-[11px] text-accent-emerald">{row.username}</div>
        </div>
      ),
    },
    {
      key: 'packageName',
      header: lang === 'vi' ? 'GÓI // SỐ LƯỢNG' : 'PACKAGE // QTY',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">{row.packageName}</div>
          <div className="text-[11px] text-ink-secondary">
            x{row.quantity || 1} • {formatDateTime(row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'amountVnd',
      align: 'right',
      header: lang === 'vi' ? 'GIÁ TRỊ' : 'VALUE',
      render: (row) => (
        <span className="font-mono text-xs font-bold tabular-nums">
          {formatVnd(row.amountVnd)}
        </span>
      ),
    },
    {
      key: 'status',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI // DUYỆT' : 'STATUS // APPROVE',
      render: (row) => {
        const isPaid = String(row.status || '').toUpperCase() === 'PAID';
        if (isPaid) {
          return (
            <div className="flex flex-col items-end gap-1 font-mono text-xs">
              <StatusTag label={`PAID (${row.approvedBy || 'SYSTEM'})`} variant="emerald" />
            </div>
          );
        }

        return (
          <button
            type="button"
            onClick={() => setActiveQrOrder(row)}
            className="border border-border-strong bg-accent-amber px-2.5 py-1 font-mono text-[11px] font-bold text-white hover:bg-ink-primary"
          >
            {lang === 'vi' ? '[KIỂM TRA & DUYỆT]' : '[INSPECT & APPROVE]'}
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Webshop */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-emerald">
            <span>[WEBSHOP // SERVER STORE &amp; VIP PRIVILEGES]</span>
            {vipAccess?.isVip && (
              <StatusTag label={`ACTIVE ${vipAccess.vipTier}`} variant="emerald" />
            )}
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'CỬA HÀNG ĐẶC QUYỀN VIP & VẬT PHẨM HỖ TRỢ'
              : 'SERVER WEBSHOP & VIP MEMBERSHIP'}
          </h1>
          <div className="mt-1 font-mono text-xs text-ink-secondary">
            {lang === 'vi'
              ? 'Vật phẩm và đặc quyền được tự động chuyển thẳng vào nhân vật trong server qua hàng đợi Web Operator.'
              : 'Packages and items are automatically delivered to your in-game character via the Web Operator queue.'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {vipAccess?.isVip && vipAccess?.vipExpiresAt && (
            <div className="border border-border-strong bg-canvas px-3 py-1.5 text-[11px] tabular-nums">
              {lang === 'vi' ? 'Hạn VIP:' : 'VIP Expires:'}{' '}
              <strong className="text-accent-emerald">
                {formatDateTime(vipAccess.vipExpiresAt, lang)}
              </strong>
            </div>
          )}

          <Link
            to="/market/npc-lookup"
            className="border border-border-strong bg-canvas px-3 py-1.5 font-semibold text-accent-amber hover:bg-subheader"
          >
            [VIP // {lang === 'vi' ? 'TRA CỨU NPC' : 'NPC LOCATOR'}]
          </Link>
        </div>
      </div>

      {/* Thông báo trạng thái giao dịch */}
      {feedback && (
        <div
          className={`border-2 px-4 py-3 font-mono text-xs ${
            feedback.type === 'error'
              ? 'border-accent-crimson bg-surface text-accent-crimson'
              : 'border-accent-emerald bg-surface text-accent-emerald'
          }`}
        >
          [{feedback.type === 'error' ? 'ERROR' : 'QUEUED'} // {feedback.text}]
        </div>
      )}

      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-subheader px-4 py-3 font-mono text-xs">
          <span className="text-ink-primary">
            {lang === 'vi'
              ? '[CHẾ ĐỘ XEM TRƯỚC]: Đăng nhập tài khoản đã liên kết nhân vật để tạo đơn nạp hoặc mua VIP bằng Vàng.'
              : '[PREVIEW MODE]: Sign in with a linked game account to create orders or purchase VIP with Gold.'}
          </span>
          <Link
            to="/login"
            className="border border-border-strong bg-ink-primary px-3.5 py-1.5 font-bold text-white hover:bg-accent-emerald"
          >
            [{lang === 'vi' ? 'ĐĂNG NHẬP NGAY' : 'SIGN IN'}]
          </Link>
        </div>
      )}

      {/* Danh sách gói bán */}
      {packagesError && (
        <div className="border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
          [ERROR // {packagesError.message}]
        </div>
      )}

      {packagesLoading ? (
        <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
          [LOADING WEBSHOP PACKAGES...]
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {packages.map((pkg) => {
            const qty = getQtyForPkg(pkg);
            const totalVnd = Number(pkg.priceVnd || 0) * qty;
            const isVipPkg = pkg.type === 'VIP';
            const isItemPkg = pkg.type === 'ITEM';

            return (
              <div
                key={pkg.id}
                className={`flex flex-col justify-between border-2 bg-surface p-5 font-mono text-xs ${
                  isVipPkg ? 'border-accent-amber' : 'border-border-strong'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <StatusTag
                        label={pkg.type}
                        variant={
                          isVipPkg ? 'amber' : pkg.type === 'SLOT' ? 'emerald' : 'neutral'
                        }
                      />
                      <span className="text-[11px] text-ink-secondary">{pkg.id}</span>
                    </div>

                    <span className="text-base font-bold text-accent-emerald tabular-nums">
                      {formatVnd(pkg.priceVnd)}
                      {isItemPkg ? ' / cái' : ''}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-sans text-base font-bold text-ink-primary">{pkg.name}</h2>
                    <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-secondary">
                      {pkg.description}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5 border-t border-border-subtle pt-3.5 tabular-nums">
                  {isItemPkg && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink-secondary">
                        {lang === 'vi' ? 'Số lượng (1 - 20):' : 'Quantity (1 - 20):'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.max(1, qty - 1),
                            }))
                          }
                          className="border border-border-strong bg-canvas px-2 py-0.5 font-bold hover:bg-subheader"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={qty}
                          onChange={(e) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                            }))
                          }
                          className="w-14 border border-border-strong bg-canvas py-0.5 text-center font-bold text-ink-primary"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuantities((prev) => ({
                              ...prev,
                              [pkg.id]: Math.min(20, qty + 1),
                            }))
                          }
                          className="border border-border-strong bg-canvas px-2 py-0.5 font-bold hover:bg-subheader"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!isAuthenticated || creatingPkgId === pkg.id}
                      onClick={() => handleCreateOrder(pkg)}
                      className="flex-1 border border-border-strong bg-ink-primary px-4 py-2 font-bold text-white hover:bg-accent-emerald disabled:opacity-50"
                    >
                      {creatingPkgId === pkg.id
                        ? '[CREATING ORDER...]'
                        : lang === 'vi'
                        ? `[MUA NGAY // ${formatVnd(totalVnd)}]`
                        : `[BUY NOW // ${formatVnd(totalVnd)}]`}
                    </button>

                    {pkg.goldPrice && (
                      <button
                        type="button"
                        disabled={!isAuthenticated || buyingGoldVip}
                        onClick={handlePurchaseVipWithGold}
                        className="border border-border-strong bg-accent-amber px-3.5 py-2 font-bold text-white hover:bg-ink-primary disabled:opacity-50"
                      >
                        {buyingGoldVip
                          ? '[QUEUING...]'
                          : lang === 'vi'
                          ? `[ĐỔI ${pkg.goldPrice} VÀNG]`
                          : `[PAY ${pkg.goldPrice} GOLD]`}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lịch sử đơn hàng cá nhân */}
      {isAuthenticated && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
            <span className="font-bold uppercase text-ink-primary">
              [MY WEBSHOP ORDERS // {user?.username} ({myOrders.length})]
            </span>
            <button
              type="button"
              onClick={() => reloadMyOrders()}
              className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold hover:bg-surface"
            >
              [REFRESH]
            </button>
          </div>

          <DataTable
            columns={myOrderColumns}
            rows={myOrders}
            rowKey={(row, idx) => row.orderCode || idx}
            loading={myOrdersLoading}
          />
        </div>
      )}

      {/* Bảng đối soát & duyệt đơn dành cho Admin */}
      {isAdmin && (
        <div className="space-y-2.5 border-t-2 border-border-strong pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs">
            <div className="flex items-center gap-2">
              <StatusTag label="ADMIN LEDGER" variant="crimson" />
              <span className="font-bold uppercase text-ink-primary">
                [QUẢN LÝ &amp; DUYỆT ĐƠN NẠP TOÀN SERVER]
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={adminStatusFilter}
                onChange={(e) => setAdminStatusFilter(e.target.value)}
                className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold"
              >
                <option value="">STATUS: ALL</option>
                <option value="PENDING">PENDING</option>
                <option value="PAID">PAID</option>
              </select>

              <button
                type="button"
                onClick={() => reloadAdminOrders()}
                className="border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold hover:bg-surface"
              >
                [REFRESH]
              </button>
            </div>
          </div>

          <DataTable
            columns={adminOrderColumns}
            rows={adminOrders}
            rowKey={(row, idx) => row.orderCode || idx}
            loading={adminOrdersLoading}
          />
        </div>
      )}

      {/* Modal QR thanh toán mẫu */}
      {activeQrOrder && (
        <SamplePaymentQrModal
          key={activeQrOrder.orderCode}
          order={activeQrOrder}
          isAdmin={isAdmin}
          onClose={() => setActiveQrOrder(null)}
          onOrderUpdated={handleOrderUpdated}
          lang={lang}
        />
      )}
    </div>
  );
}