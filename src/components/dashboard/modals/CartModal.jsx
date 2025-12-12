import { formatPeso } from "../../../utils/bookUtils";
import {
  accentButton,
  modalShell,
  mutedCard,
  overlayBackdrop,
  sectionTitle,
  tintedRose,
} from "../theme";

function CartModal({ isOpen, cart, onClose, onRemove, onCheckout, total }) {
  if (!isOpen) return null;

  const itemCountLabel = `${cart.length} ${
    cart.length === 1 ? "item" : "items"
  }`;

  return (
    <div className={overlayBackdrop} onClick={onClose}>
      <div
        className={`${modalShell} max-w-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-4 rounded-t-4xl bg-linear-to-r from-emerald-600 to-sky-500 px-6 py-5 text-white shadow-inner shadow-emerald-900/20">
          <div>
            <p className={sectionTitle}>Cart</p>
            <h2 className="text-2xl font-semibold text-white">Shopping Cart</h2>
            <p className="text-sm text-white/80">{itemCountLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white transition hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-16 text-center text-slate-500">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl">
              🛒
            </div>
            <p className="text-lg font-semibold text-slate-900">
              Your cart is empty
            </p>
            <p className="text-sm text-slate-500">
              Add some books to get started.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-4 px-6 py-6">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className={`${mutedCard} flex gap-4 border-slate-100/60 bg-white/95 p-4 shadow-sm shadow-slate-900/5 hover:border-emerald-200`}
                >
                  {item.image1Url ? (
                    <img
                      src={item.image1Url}
                      alt={item.title}
                      className="w-20 h-28 object-cover rounded-xl"
                    />
                  ) : (
                    <div className="flex h-28 w-20 items-center justify-center rounded-2xl bg-linear-to-br from-emerald-50 via-white to-sky-50 text-3xl text-slate-400">
                      📘
                    </div>
                  )}
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {item.author || "Unknown author"}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-emerald-700">
                      {formatPeso(item.askingPrice || item.estimatedValue)}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemove(item.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 bg-rose-50/80 text-rose-500 transition hover:border-rose-200"
                    title="Remove"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>

            <div className="sticky bottom-0 rounded-b-4xl border-t border-slate-100 bg-white/95 px-6 py-6 shadow-lg shadow-slate-900/5">
              <div
                className={`${tintedRose} flex items-center justify-between rounded-2xl border border-rose-100/70 bg-rose-50/60 px-4 py-4 text-rose-900`}
              >
                <span className="text-sm font-semibold uppercase tracking-[0.3em] text-rose-500">
                  Total
                </span>
                <span className="text-2xl font-semibold text-rose-600">
                  {formatPeso(total)}
                </span>
              </div>
              <button
                onClick={onCheckout}
                className={`${accentButton} mt-4 w-full justify-center text-base`}
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CartModal;
