import { useState } from "react";
import { ref, update } from "firebase/database";
import { db } from "../../../services/firebase";
import { formatPeso } from "../../../utils/bookUtils";

function SellerOrdersModal({ isOpen, sellerOrders, onClose, currentUser }) {
  const [activeTab, setActiveTab] = useState("pending");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showApproveModal, setShowApproveModal] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [pickupLocation, setPickupLocation] = useState(
    "Main Library - Front Desk"
  );
  const [pickupTime, setPickupTime] = useState("");
  const [notes, setNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  const getPickupLocations = (sellerType) => {
    if (sellerType === "admin") {
      return [
        "Main Library - Front Desk",
        "Main Library - Information Center",
        "College Library - Entrance",
      ];
    }
    return [
      "Main Library - Front Desk",
      "Main Library - Information Center",
      "College Library - Entrance",
      "Student Lounge - Building A",
      "Cafeteria - Meeting Point",
      "Campus Courtyard",
      "Parking Lot - Main Gate",
    ];
  };

  if (!isOpen) return null;

  const pendingOrders = sellerOrders.filter((o) => o.status === "pending");
  const approvedOrders = sellerOrders.filter((o) => o.status === "approved");
  const completedOrders = sellerOrders.filter(
    (o) => o.status === "completed" || o.status === "rejected"
  );

  const generateQRCodeUrl = (orderId) => {
    const qrData = encodeURIComponent(orderId);
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${qrData}&bgcolor=5e222a&color=ffffff&margin=20`;
  };

  const getBuyerOrderRef = (order) => {
    const buyerPath =
      order.orderType === "marketplace" || order.sellerType === "student"
        ? `marketOrders/${order.userId}/${order.orderId}`
        : `orders/${order.userId}/${order.orderId}`;
    return ref(db, buyerPath);
  };

  const handleApproveOrder = async (order) => {
    if (!pickupLocation || !pickupTime) {
      alert("Please provide pickup location and time");
      return;
    }

    setProcessing(true);
    try {
      const updates = {
        status: "approved",
        approvedAt: new Date().toISOString(),
        pickupLocation,
        pickupTime,
        pickupNotes: notes,
      };

      // Update buyer's order
      await update(getBuyerOrderRef(order), updates);

      // Update seller's order
      await update(
        ref(db, `sellerOrders/${currentUser.uid}/${order.orderId}`),
        updates
      );

      // Create notification for buyer
      const notificationId = `NOTIF-${Date.now()}`;
      await update(ref(db, `notifications/${order.userId}/${notificationId}`), {
        type: "order_approved",
        orderId: order.orderId,
        message: `Your order #${order.orderId} has been approved! Ready for pickup.`,
        pickupLocation,
        pickupTime,
        pickupNotes: notes,
        read: false,
        createdAt: new Date().toISOString(),
      });

      setShowApproveModal(null);
      setPickupLocation("Main Library - Front Desk");
      setPickupTime("");
      setNotes("");
      alert("✅ Order approved! Buyer has been notified.");
    } catch (error) {
      console.error("Error approving order:", error);
      alert("❌ Failed to approve order");
    } finally {
      setProcessing(false);
    }
  };

  const handleRejectOrder = async (order) => {
    if (!confirm("Are you sure you want to reject this order?")) return;

    setProcessing(true);
    try {
      const updates = {
        status: "rejected",
        rejectedAt: new Date().toISOString(),
      };

      await update(getBuyerOrderRef(order), updates);
      await update(
        ref(db, `sellerOrders/${currentUser.uid}/${order.orderId}`),
        updates
      );

      const notificationId = `NOTIF-${Date.now()}`;
      await update(ref(db, `notifications/${order.userId}/${notificationId}`), {
        type: "order_rejected",
        orderId: order.orderId,
        message: `Order #${order.orderId} was not approved.`,
        read: false,
        createdAt: new Date().toISOString(),
      });

      alert("❌ Order rejected. Buyer has been notified.");
    } catch (error) {
      console.error("Error rejecting order:", error);
      alert("❌ Failed to reject order");
    } finally {
      setProcessing(false);
    }
  };

  const handleCompleteOrder = async (order) => {
    if (!confirm("Mark this order as completed (picked up)?")) return;

    setProcessing(true);
    try {
      const updates = {
        status: "completed",
        completedAt: new Date().toISOString(),
      };

      await update(getBuyerOrderRef(order), updates);
      await update(
        ref(db, `sellerOrders/${currentUser.uid}/${order.orderId}`),
        updates
      );

      const notificationId = `NOTIF-${Date.now()}`;
      await update(ref(db, `notifications/${order.userId}/${notificationId}`), {
        type: "order_completed",
        orderId: order.orderId,
        message: `Order #${order.orderId} has been completed. Thank you!`,
        read: false,
        createdAt: new Date().toISOString(),
      });

      alert("✅ Order marked as completed!");
    } catch (error) {
      console.error("Error completing order:", error);
      alert("❌ Failed to complete order");
    } finally {
      setProcessing(false);
    }
  };

  const getItemPrice = (item) => {
    const raw =
      item?.price ?? item?.askingPrice ?? item?.estimatedValue ?? item?.value;
    const numeric = Number(raw);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
  };

  const getItemQuantity = (item) => {
    const numeric = Number(item?.quantity ?? 1);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
  };

  const computeOrderTotal = (order) => {
    const explicit = Number(order?.total);
    if (Number.isFinite(explicit) && explicit > 0) return explicit;

    const items = Array.isArray(order?.items) ? order.items : [];
    return items.reduce(
      (sum, item) => sum + getItemPrice(item) * getItemQuantity(item),
      0
    );
  };

  const renderOrderCard = (order) => (
    <div
      key={order.orderId}
      className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm hover:shadow-md transition"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 space-y-1">
          <p className="text-[11px] uppercase tracking-[0.12em] text-gray-500 font-semibold">
            Order #{order.orderId}
          </p>
          <p className="text-xs text-gray-500">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
          <p className="text-xs text-gray-600">
            Buyer: {order.buyerEmail || "Unknown"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
              order.status === "approved"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                : order.status === "completed"
                ? "bg-blue-50 text-blue-700 border border-blue-100"
                : order.status === "rejected"
                ? "bg-rose-50 text-rose-700 border border-rose-100"
                : "bg-amber-50 text-amber-700 border border-amber-100"
            }`}
          >
            {order.status === "approved"
              ? "Approved"
              : order.status === "completed"
              ? "Completed"
              : order.status === "rejected"
              ? "Rejected"
              : "Pending"}
          </span>
          <button
            onClick={() => setReceiptOrder(order)}
            className="rounded-full border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
          >
            View receipt
          </button>
        </div>
      </div>

      <div className="border border-gray-100 rounded-2xl bg-gray-50/70 p-4 mb-4">
        {order.items.map((item, idx) => (
          <div
            key={idx}
            className="flex justify-between items-center gap-3 py-2"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 flex items-center justify-center bg-gray-100 rounded-xl text-xl shrink-0 overflow-hidden">
                {item.image1Url ? (
                  <img
                    src={item.image1Url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  "📖"
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {item.title}
                </p>
                <p className="text-xs text-gray-500 truncate">{item.author}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-[#11302b]">
                {formatPeso(getItemPrice(item))}
              </p>
              <p className="text-[11px] text-gray-500">×{item.quantity || 1}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.14em] text-gray-500 font-semibold">
            Order Total
          </p>
          <p className="text-2xl font-bold text-[#11302b]">
            {formatPeso(computeOrderTotal(order))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {order.status === "approved" && (
            <>
              <button
                onClick={() => setSelectedOrder(order)}
                className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-emerald-700"
              >
                Show QR
              </button>
              <button
                onClick={() => handleCompleteOrder(order)}
                disabled={processing}
                className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50"
              >
                Mark picked up
              </button>
            </>
          )}
          {order.status === "pending" && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowApproveModal(order)}
                disabled={processing}
                className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-emerald-700 disabled:opacity-50"
              >
                Approve
              </button>
              <button
                onClick={() => handleRejectOrder(order)}
                disabled={processing}
                className="rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-rose-600 disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          )}
        </div>
      </div>

      {order.status === "approved" && order.pickupLocation && (
        <div className="mt-4 border-t border-gray-100 pt-4">
          <div className="bg-emerald-50/50 rounded-2xl p-3 text-sm space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] text-emerald-700 font-semibold">
              Pickup Details
            </p>
            <p className="text-emerald-900 font-medium">
              {order.pickupLocation}
            </p>
            <p className="text-emerald-700 text-xs">⏰ {order.pickupTime}</p>
            {order.pickupNotes && (
              <p className="text-emerald-600 text-xs mt-1">
                Note: {order.pickupNotes}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
        onClick={onClose}
      >
        <div
          className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sticky top-0 bg-white border-b border-gray-100 p-6 rounded-t-3xl z-10">
            <div className="flex justify-between items-start gap-3 mb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-gray-500 font-semibold">
                  Orders
                </p>
                <h2 className="text-2xl font-bold text-gray-900">
                  Customer Orders
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Track all incoming requests, approvals, and history in one
                  glance.
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 text-gray-700 hover:bg-gray-50"
              >
                ✕
              </button>
            </div>

            <div className="flex gap-3 bg-gray-50 rounded-2xl p-1">
              <button
                onClick={() => setActiveTab("pending")}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition shadow-sm ${
                  activeTab === "pending"
                    ? "bg-white text-amber-700 border border-amber-100 shadow"
                    : "text-gray-600 hover:bg-white"
                }`}
              >
                ⏳ Pending
                <span
                  className={`ml-2 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    activeTab === "pending"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {pendingOrders.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("approved")}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition shadow-sm ${
                  activeTab === "approved"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-100 shadow"
                    : "text-gray-600 hover:bg-white"
                }`}
              >
                ✓ Approved
                <span
                  className={`ml-2 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    activeTab === "approved"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {approvedOrders.length}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("completed")}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold transition shadow-sm ${
                  activeTab === "completed"
                    ? "bg-gray-100 text-gray-800 border border-gray-200 shadow"
                    : "text-gray-600 hover:bg-white"
                }`}
              >
                📋 History
                <span
                  className={`ml-2 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    activeTab === "completed"
                      ? "bg-gray-300 text-gray-800"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {completedOrders.length}
                </span>
              </button>
            </div>
          </div>

          <div className="p-6">
            {(() => {
              const displayOrders =
                activeTab === "pending"
                  ? pendingOrders
                  : activeTab === "approved"
                  ? approvedOrders
                  : completedOrders;

              if (displayOrders.length === 0) {
                return (
                  <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center">
                    <div className="text-4xl mb-3">
                      {activeTab === "pending"
                        ? "⏳"
                        : activeTab === "approved"
                        ? "✓"
                        : "📋"}
                    </div>
                    <p className="text-gray-600 font-medium">
                      No {activeTab} orders
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      {activeTab === "pending"
                        ? "New orders will appear here"
                        : activeTab === "approved"
                        ? "Approved orders awaiting pickup"
                        : "Completed orders history"}
                    </p>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {displayOrders.map(renderOrderCard)}
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Approve Order Modal */}
      {showApproveModal && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowApproveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              ✓ Approve Order
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Order #{showApproveModal.orderId}
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Pickup Location *
                  {showApproveModal?.sellerType === "admin" && (
                    <span className="ml-2 text-xs text-purple-600 font-normal">
                      (Library only for admin books)
                    </span>
                  )}
                </label>
                <select
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  className="w-full rounded-lg border-2 border-gray-200 px-4 py-2.5 focus:border-[#56806d] focus:ring-0"
                >
                  {getPickupLocations(showApproveModal?.sellerType).map(
                    (location) => (
                      <option key={location} value={location}>
                        {location}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Pickup Time *
                </label>
                <input
                  type="datetime-local"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="w-full rounded-lg border-2 border-gray-200 px-4 py-2.5 focus:border-[#56806d] focus:ring-0"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Additional Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="E.g., Look for the person in a red jacket..."
                  className="w-full rounded-lg border-2 border-gray-200 px-4 py-2.5 focus:border-[#56806d] focus:ring-0 h-20 resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowApproveModal(null)}
                className="flex-1 rounded-xl border-2 border-gray-200 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleApproveOrder(showApproveModal)}
                disabled={processing}
                className="flex-1 rounded-xl bg-green-600 px-4 py-2.5 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                {processing ? "Approving..." : "✓ Approve"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-linear-to-br from-[#11302b] to-[#1a4a40] p-6 text-center">
              <h3 className="text-2xl font-bold text-white mb-2">
                Buyer's QR Code
              </h3>
              <p className="text-white/80 text-sm">
                Scan this when buyer arrives
              </p>
            </div>

            <div className="p-8 text-center">
              <div className="bg-white rounded-2xl p-6 shadow-inner border-2 border-gray-100 mb-6">
                <img
                  src={generateQRCodeUrl(selectedOrder.orderId)}
                  alt="QR Code"
                  className="w-full h-auto mx-auto"
                />
              </div>
              <p className="text-sm font-mono text-gray-600 mb-2">
                Order #{selectedOrder.orderId}
              </p>
              <button
                onClick={() => setSelectedOrder(null)}
                className="w-full rounded-xl bg-[#11302b] px-4 py-3 font-semibold text-white hover:bg-[#1a4a40]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => setReceiptOrder(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-linear-to-r from-[#11302b] to-[#1a4a40] p-6 flex items-center justify-between rounded-t-3xl">
              <div>
                <p className="text-white/80 text-sm">Order Receipt</p>
                <h3 className="text-2xl font-bold text-white mt-1">
                  #{receiptOrder.orderId}
                </h3>
                <p className="text-white/80 text-xs mt-1">
                  Placed {new Date(receiptOrder.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setReceiptOrder(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500 font-semibold">
                    Buyer
                  </p>
                  <p className="text-sm font-semibold text-gray-900 mt-1">
                    {receiptOrder.buyerEmail || "Unknown buyer"}
                  </p>
                  <p className="text-xs text-gray-600 mt-1">
                    Status: {receiptOrder.status}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-500 font-semibold">
                    Order Type
                  </p>
                  <p className="text-sm font-semibold text-gray-900 mt-1">
                    {receiptOrder.sellerType === "admin"
                      ? "Library Book"
                      : "Student Marketplace"}
                  </p>
                  {receiptOrder.pickupLocation && (
                    <p className="text-xs text-gray-600 mt-1">
                      Pickup: {receiptOrder.pickupLocation}
                    </p>
                  )}
                  {receiptOrder.pickupTime && (
                    <p className="text-xs text-gray-600">
                      Time: {new Date(receiptOrder.pickupTime).toLocaleString()}
                    </p>
                  )}
                  {receiptOrder.pickupNotes && (
                    <p className="text-xs text-gray-500 mt-1">
                      Note: {receiptOrder.pickupNotes}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-gray-200">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                  <p className="text-sm font-semibold text-gray-900">Items</p>
                  <p className="text-sm text-gray-600">
                    {receiptOrder.items.length} item(s)
                  </p>
                </div>
                <div className="divide-y divide-gray-100">
                  {receiptOrder.items.map((item, idx) => (
                    <div key={idx} className="flex gap-3 px-4 py-3">
                      <div className="w-14 h-20 flex items-center justify-center bg-gray-100 rounded-lg text-xl shrink-0 overflow-hidden">
                        {item.image1Url ? (
                          <img
                            src={item.image1Url}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          "📖"
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-gray-600 truncate">
                          {item.author}
                        </p>
                        <p className="text-sm font-bold text-[#11302b] mt-1">
                          {formatPeso(getItemPrice(item))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
                  <p className="text-sm font-semibold text-gray-700">Total</p>
                  <p className="text-xl font-bold text-[#11302b]">
                    {formatPeso(computeOrderTotal(receiptOrder))}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={() => setReceiptOrder(null)}
                  className="rounded-xl bg-[#11302b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1a4a40]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default SellerOrdersModal;
