import { useState } from "react";
import { formatPeso } from "../../../utils/bookUtils";
import {
  accentButton,
  destructiveButton,
  ghostButton,
  modalShell,
  mutedCard,
  overlayBackdrop,
  sectionGrid,
  sectionTitle,
  statusVariants,
  subtleBadge,
  tintedEmerald,
  tintedRose,
  tintedSky,
} from "../theme";

function BuyerOrdersModal({ isOpen, orders = [], onClose, onCancelOrder }) {
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState("pending");
  const [orderToCancel, setOrderToCancel] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  if (!isOpen) return null;

  const pendingOrders = orders.filter((order) => order.status === "pending");
  const approvedOrders = orders.filter((order) => order.status === "approved");
  const historyOrders = orders.filter((order) =>
    ["rejected", "completed"].includes(order.status)
  );

  const tabs = [
    {
      id: "pending",
      label: "Pending",
      icon: "⏳",
      count: pendingOrders.length,
    },
    {
      id: "approved",
      label: "Approved",
      icon: "✓",
      count: approvedOrders.length,
    },
    {
      id: "history",
      label: "History",
      icon: "🕓",
      count: historyOrders.length,
    },
  ];

  const activeOrders =
    activeTab === "pending"
      ? pendingOrders
      : activeTab === "approved"
      ? approvedOrders
      : historyOrders;

  const emptyCopy = {
    pending:
      "New buyer requests will land here as soon as they submit checkout.",
    approved: "Keep an eye on approved orders ready for pickup or meetups.",
    history: "Completed and rejected orders will stay archived for reference.",
  }[activeTab];

  const getStatusClasses = (status) => {
    switch (status) {
      case "approved":
        return statusVariants.approved;
      case "rejected":
        return statusVariants.rejected;
      case "completed":
        return statusVariants.completed;
      default:
        return statusVariants.pending;
    }
  };

  const formatDate = (value) => {
    if (!value) return "Awaiting schedule";
    try {
      if (typeof value === "string") {
        return new Date(value).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
      }
      if (value.toDate) {
        return value.toDate().toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
      }
      if (value.seconds) {
        return new Date(value.seconds * 1000).toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        });
      }
      return new Date(value).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch (error) {
      return "Awaiting schedule";
    }
  };

  const generateQRCodeUrl = (orderId) => {
    const qrData = encodeURIComponent(orderId);
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${qrData}&bgcolor=1d2433&color=ffffff&margin=20`;
  };

  const closeModal = () => {
    setSelectedOrder(null);
    setOrderToCancel(null);
    onClose?.();
  };

  const handleCancelOrder = async () => {
    if (!orderToCancel || !onCancelOrder) return;
    setIsCancelling(true);
    try {
      await onCancelOrder(orderToCancel);
      setOrderToCancel(null);
    } finally {
      setIsCancelling(false);
    }
  };

  const parseMoney = (raw) => {
    if (raw == null) return 0;
    const cleaned = String(raw).replace(/[^0-9.]/g, "");
    const numeric = Number(cleaned);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
  };

  const getItemPrice = (item) =>
    parseMoney(
      item?.price ?? item?.askingPrice ?? item?.estimatedValue ?? item?.value
    );

  const getItemQuantity = (item) => {
    const numeric = Number(item?.quantity ?? 1);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
  };

  const computeOrderTotal = (order) => {
    const explicit = parseMoney(order?.total);
    if (explicit > 0) return explicit;

    const items = Array.isArray(order?.items) ? order.items : [];
    return items.reduce(
      (sum, item) => sum + getItemPrice(item) * getItemQuantity(item),
      0
    );
  };

  return (
    <>
      <div className={overlayBackdrop} onClick={closeModal}>
        <div
          className={`${modalShell} relative`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={closeModal}
            className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 text-slate-500 shadow-sm transition hover:text-emerald-600"
            aria-label="Close orders"
          >
            ✕
          </button>

          <div className="space-y-6 p-6 sm:p-8">
            <div className="space-y-2 pr-10">
              <p className={sectionTitle}>orders</p>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    Your Orders
                  </h2>
                  <p className="text-sm text-slate-500">
                    Track all incoming requests, approvals, and archived history
                    in one glance.
                  </p>
                </div>
                <span className={`${subtleBadge} text-slate-700`}>
                  {orders.length} total orders
                </span>
              </div>
            </div>

            <div className={`${sectionGrid} sm:grid-cols-3`}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    activeTab === tab.id
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 shadow-sm shadow-emerald-200/60"
                      : "border-slate-100 bg-white/70 text-slate-500 hover:border-emerald-100 hover:text-emerald-700"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className="text-base">{tab.icon}</span>
                    {tab.label}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      activeTab === tab.id
                        ? "bg-white/90 text-emerald-600"
                        : "bg-slate-100/80 text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {activeOrders.length === 0 && (
                <div className={`${mutedCard} text-center`}>
                  <div className="flex flex-col items-center gap-3">
                    <div className="rounded-2xl bg-emerald-50 p-4 text-3xl">
                      🌿
                    </div>
                    <div>
                      <p className="text-base font-semibold text-slate-900">
                        Nothing yet
                      </p>
                      <p className="text-sm text-slate-500">{emptyCopy}</p>
                    </div>
                  </div>
                </div>
              )}

              {activeOrders.map((order) => (
                <article
                  key={order.orderId}
                  className={`${mutedCard} space-y-5`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                        Order #{order.orderId}
                      </p>
                      <p className="text-sm text-slate-500">
                        Placed {formatDate(order.createdAt || order.timestamp)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusClasses(
                        order.status
                      )}`}
                    >
                      <span className="text-base">
                        {order.status === "approved" && "✅"}
                        {order.status === "pending" && "🕒"}
                        {order.status === "rejected" && "🚫"}
                        {order.status === "completed" && "🎉"}
                      </span>
                      {order.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {(order.items || []).map((item) => (
                      <div
                        key={`${order.orderId}-${item.title}`}
                        className="flex min-w-[180px] flex-1 items-center gap-3 rounded-2xl border border-slate-100/80 bg-slate-50/80 px-3 py-2 text-sm"
                      >
                        <div className="flex flex-col">
                          <p className="font-semibold text-slate-800">
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.author || "Unknown"}
                          </p>
                        </div>
                        <span className="ml-auto text-xs font-semibold text-slate-500">
                          ×{getItemQuantity(item)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                        Order total
                      </p>
                      <p className="text-2xl font-semibold text-slate-900">
                        {formatPeso(computeOrderTotal(order))}
                      </p>
                      {order.pickupLocation && (
                        <p className="text-sm text-slate-500">
                          Pickup: {order.pickupLocation}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className={ghostButton}
                      >
                        View receipt
                      </button>
                      {order.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => setOrderToCancel(order)}
                          className={destructiveButton}
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-xl"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className={`${modalShell} max-w-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-6 p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className={sectionTitle}>order receipt</p>
                  <h3 className="text-2xl font-semibold text-slate-900">
                    #{selectedOrder.orderId}
                  </h3>
                  <p className="text-sm text-slate-500">
                    Approved schedule: {formatDate(selectedOrder.pickupTime)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-2xl border border-slate-200/80 px-3 py-2 text-sm font-semibold text-slate-600 hover:text-emerald-600"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className={`${tintedEmerald} p-5 space-y-2`}>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                    pickup info
                  </p>
                  <p className="text-base font-semibold">
                    {selectedOrder.pickupLocation || "Seller to coordinate"}
                  </p>
                  <p className="text-sm text-emerald-700/80">
                    {selectedOrder.pickupNotes || "No additional notes."}
                  </p>
                </div>
                <div className={`${tintedSky} p-5 space-y-2`}>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
                    buyer
                  </p>
                  <p className="text-base font-semibold">
                    {selectedOrder.buyerName || "Accountè user"}
                  </p>
                  <p className="text-sm text-sky-700/80">
                    {selectedOrder.contact ||
                      selectedOrder.buyerEmail ||
                      "No contact provided"}
                  </p>
                </div>
              </div>

              <div className={`${mutedCard} space-y-3`}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">
                    Purchased items
                  </p>
                  <span className={`${subtleBadge} text-slate-600`}>
                    {selectedOrder.items?.length || 0} titles
                  </span>
                </div>
                <div className="space-y-2">
                  {(selectedOrder.items || []).map((item) => (
                    <div
                      key={`${selectedOrder.orderId}-${item.title}`}
                      className="flex items-center justify-between rounded-2xl bg-slate-50/70 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {item.title}
                        </p>
                        {item.author && (
                          <p className="text-xs text-slate-500">
                            {item.author}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-slate-800">
                          {formatPeso(getItemPrice(item))}
                        </p>
                        <p className="text-xs text-slate-500">
                          ×{getItemQuantity(item)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className={`${mutedCard} space-y-3`}>
                  <p className="text-sm font-semibold text-slate-700">
                    Order summary
                  </p>
                  <div className="space-y-1 text-sm text-slate-500">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>
                        {formatPeso(computeOrderTotal(selectedOrder))}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payment method</span>
                      <span>{selectedOrder.paymentMethod || "Meetup"}</span>
                    </div>
                  </div>
                </div>
                <div className={`${mutedCard} space-y-4 text-center`}>
                  <p className="text-sm font-semibold text-slate-700">
                    Pickup QR
                  </p>
                  <img
                    src={generateQRCodeUrl(selectedOrder.orderId)}
                    alt={`QR code for order ${selectedOrder.orderId}`}
                    className="mx-auto h-40 w-40 rounded-2xl border border-slate-100 bg-white p-3"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={ghostButton}
                      onClick={() => {
                        const qrUrl = generateQRCodeUrl(selectedOrder.orderId);
                        const link = document.createElement("a");
                        link.href = qrUrl;
                        link.download = `order-${selectedOrder.orderId}-qr.png`;
                        link.click();
                      }}
                    >
                      Save PNG
                    </button>
                    <button
                      type="button"
                      className={accentButton}
                      onClick={() => window.print?.()}
                    >
                      Print receipt
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {orderToCancel && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur"
          onClick={() => (!isCancelling ? setOrderToCancel(null) : null)}
        >
          <div
            className="w-full max-w-md rounded-[28px] bg-white/95 p-6 text-left shadow-2xl shadow-amber-500/20 ring-1 ring-amber-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-2xl text-amber-600">
                ⚠️
              </div>
              <div>
                <p className="text-base font-semibold text-slate-900">
                  Cancel order #{orderToCancel.orderId}?
                </p>
                <p className="text-sm text-slate-500">
                  This removes the request from your list and notifies the
                  seller. This cannot be undone.
                </p>
              </div>
            </div>
            <div className={`${tintedRose} mb-4 space-y-1 p-4 text-sm`}>
              <p className="font-semibold">Items</p>
              <p className="text-amber-900/80">
                {(orderToCancel.items || [])
                  .map((item) => item.title)
                  .join(", ")}
              </p>
              <p className="text-sm">
                Total:{" "}
                <span className="font-semibold">
                  {formatPeso(orderToCancel.total)}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setOrderToCancel(null)}
                disabled={isCancelling}
                className={ghostButton}
              >
                Keep order
              </button>
              <button
                type="button"
                disabled={isCancelling}
                onClick={handleCancelOrder}
                className={destructiveButton}
              >
                {isCancelling ? "Cancelling..." : "Yes, cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default BuyerOrdersModal;
