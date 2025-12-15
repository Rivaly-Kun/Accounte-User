import { useEffect, useMemo, useRef, useState } from "react";
import { onValue, ref, set, remove, update } from "firebase/database";
import { signOut, onAuthStateChanged } from "firebase/auth";
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";
import { db, auth, storage } from "../services/firebase";
import {
  BOOKS_PATH,
  CATEGORY_FILTERS,
  departmentLabel,
  ensureArray,
  formatPeso,
  normalizeBookEntry,
  normalizeBooks,
} from "../utils/bookUtils";
import BookDetailModal from "../components/dashboard/BookDetailModal";
import ProfileModal from "../components/dashboard/ProfileModal";
import CartModal from "../components/dashboard/modals/CartModal";
import FavoritesModal from "../components/dashboard/modals/FavoritesModal";
import AddBookModal from "../components/dashboard/modals/AddBookModal";
import BuyerOrdersModal from "../components/dashboard/modals/OrdersModal";
import SellerOrdersModal from "../components/dashboard/modals/SellerOrdersModal";
import NotificationsModal from "../components/dashboard/modals/NotificationsModal";

function Dashboard() {
  const [books, setBooks] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState(null);
  const [activeTab, setActiveTab] = useState("admin"); // "admin" or "preowned"
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [cartCount, setCartCount] = useState(0);
  const [favoritesCount, setFavoritesCount] = useState(0);
  const [showCartModal, setShowCartModal] = useState(false);
  const [showFavoritesModal, setShowFavoritesModal] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const [showAddBookModal, setShowAddBookModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatWith, setChatWith] = useState(null);
  const [activeChatUser, setActiveChatUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [chatImage, setChatImage] = useState(null);
  const [uploadingChatImage, setUploadingChatImage] = useState(false);
  const [showChatReportModal, setShowChatReportModal] = useState(false);
  const [chatReportReasons, setChatReportReasons] = useState({
    spam: false,
    inappropriate: false,
    scam: false,
    harassment: false,
    fake: false,
  });
  const [customChatReport, setCustomChatReport] = useState("");
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [orders, setOrders] = useState([]);
  const [showSellerOrdersModal, setShowSellerOrdersModal] = useState(false);
  const [sellerOrders, setSellerOrders] = useState([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [activeChats, setActiveChats] = useState([]);
  const [showMyBooksModal, setShowMyBooksModal] = useState(false);
  const [myBooks, setMyBooks] = useState([]);
  const [showSellerProfileModal, setShowSellerProfileModal] = useState(false);
  const [selectedSeller, setSelectedSeller] = useState(null);
  const [showEditBookModal, setShowEditBookModal] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [frontImage, setFrontImage] = useState(null);
  const [backImage, setBackImage] = useState(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const profileMenuRef = useRef(null);
  const [newBook, setNewBook] = useState({
    title: "",
    author: "",
    isbn: "",
    department: "GENED",
    condition: "good",
    askingPrice: "",
    estimatedValue: "",
    quantity: 1,
    description: "",
  });

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  // Get current user and load cart/favorites
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Load cart
        const cartRef = ref(db, `cart/${currentUser.uid}`);
        onValue(cartRef, (snapshot) => {
          const cartData = snapshot.val();
          const items = cartData ? Object.values(cartData) : [];
          setCart(items);
          setCartCount(items.length);
        });

        // Load favorites
        const favRef = ref(db, `favorites/${currentUser.uid}`);
        onValue(favRef, (snapshot) => {
          const favData = snapshot.val();
          const items = favData ? Object.values(favData) : [];
          setFavorites(items);
          setFavoritesCount(items.length);
        });

        // Load orders from both admin store and marketplace transactions
        let adminOrdersList = [];
        let marketplaceOrdersList = [];
        let adminOrderStatuses = {};

        const syncBuyerOrders = () => {
          const combined = [...adminOrdersList, ...marketplaceOrdersList]
            .map((order) => {
              const adminStatus = adminOrderStatuses[order.orderId];
              if (!adminStatus) return order;

              const shouldOverride =
                adminStatus.updatedAt &&
                (!order.updatedAt || adminStatus.updatedAt >= order.updatedAt);

              if (shouldOverride) {
                return {
                  ...order,
                  status: adminStatus.status || order.status,
                  updatedAt: adminStatus.updatedAt,
                };
              }
              return order;
            })
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          setOrders(combined);
        };

        const ordersRef = ref(db, `orders/${currentUser.uid}`);
        onValue(ordersRef, (snapshot) => {
          const ordersData = snapshot.val();
          adminOrdersList = ordersData ? Object.values(ordersData) : [];
          syncBuyerOrders();
        });

        const marketplaceOrdersRef = ref(db, `marketOrders/${currentUser.uid}`);
        onValue(marketplaceOrdersRef, (snapshot) => {
          const marketOrdersData = snapshot.val();
          marketplaceOrdersList = marketOrdersData
            ? Object.values(marketOrdersData)
            : [];
          syncBuyerOrders();
        });

        // Admin order status mirror (used to move approved -> completed when admins finish processing)
        const adminOrdersStatusRef = ref(db, "admin/orders");
        onValue(adminOrdersStatusRef, (snapshot) => {
          const adminOrdersData = snapshot.val();
          if (adminOrdersData) {
            adminOrderStatuses = Object.fromEntries(
              Object.entries(adminOrdersData).map(([orderId, data]) => [
                orderId,
                { status: data.status, updatedAt: data.updatedAt },
              ])
            );
          } else {
            adminOrderStatuses = {};
          }
          syncBuyerOrders();
        });

        // Load seller orders (orders for books you're selling)
        const sellerOrdersRef = ref(db, `sellerOrders/${currentUser.uid}`);
        onValue(sellerOrdersRef, (snapshot) => {
          const sellerOrdersData = snapshot.val();
          const sellerOrdersList = sellerOrdersData
            ? Object.values(sellerOrdersData)
            : [];
          setSellerOrders(sellerOrdersList);
        });

        // Load notifications
        const notificationsRef = ref(db, `notifications/${currentUser.uid}`);
        onValue(notificationsRef, (snapshot) => {
          const notifsData = snapshot.val();
          if (notifsData) {
            const notifsList = Object.entries(notifsData)
              .filter(([_, notif]) => !notif.deleted)
              .map(([id, notif]) => ({ id, ...notif }))
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setNotifications(notifsList);
          } else {
            setNotifications([]);
          }
        });

        // Load user's approved books from marketplace and pending listings
        const marketRef = ref(db, "marketplace");
        const pendingRef = ref(db, "adminPortal/pendingListings");

        const unsubMarket = onValue(marketRef, (snapshot) => {
          const allMarketBooks = snapshot.val();
          let userApprovedBooks = [];
          if (allMarketBooks) {
            userApprovedBooks = Object.entries(allMarketBooks)
              .filter(
                ([, book]) =>
                  book.sellerId === currentUser.uid &&
                  book.status === "approved"
              )
              .map(([id, book]) => ({ id, ...book, approved: true }));
          }

          // Fetch pending books
          onValue(pendingRef, (pendingSnapshot) => {
            const pendingBooks = pendingSnapshot.val();
            let userPendingBooks = [];
            if (pendingBooks) {
              userPendingBooks = Object.entries(pendingBooks)
                .filter(([, book]) => book.sellerId === currentUser.uid)
                .map(([id, book]) => ({ id, ...book, pendingApproval: true }));
            }
            // Combine approved and pending books
            setMyBooks([...userApprovedBooks, ...userPendingBooks]);
          });
        });

        // Load active chats
        const chatsRef = ref(db, "chats");
        onValue(chatsRef, (snapshot) => {
          const chatsData = snapshot.val();
          if (chatsData) {
            const userChats = Object.keys(chatsData)
              .filter((chatId) => chatId.includes(currentUser.uid))
              .map((chatId) => {
                const messages = Object.values(chatsData[chatId]);
                const lastMessage = messages[messages.length - 1];
                const otherUserId = chatId
                  .split("_")
                  .find((id) => id !== currentUser.uid);
                return {
                  chatId,
                  otherUserId,
                  lastMessage,
                  timestamp: lastMessage?.timestamp,
                };
              })
              .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setActiveChats(userChats);
          }
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // Load all users for user details
  useEffect(() => {
    const membersRef = ref(db, "members");
    const unsubscribe = onValue(membersRef, (snapshot) => {
      const membersData = snapshot.val();
      if (membersData) {
        const usersList = Object.entries(membersData).map(([uid, data]) => ({
          uid,
          ...data,
        }));
        setAllUsers(usersList);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const addToCart = async (book) => {
    if (!user) return;
    try {
      const cartItem = {
        id: book.id,
        title: book.title,
        author: book.author,
        askingPrice: book.askingPrice,
        estimatedValue: book.estimatedValue,
        image1Url: book.image1Url,
        sellerId: book.sellerId || "admin",
        sellerType: book.sellerId ? "student" : "admin",
        addedAt: new Date().toISOString(),
      };
      await set(ref(db, `cart/${user.uid}/${book.id}`), cartItem);
      setCheckoutMessage("✅ Added to cart!");
      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Error adding to cart:", error);
    }
  };

  const removeFromCart = async (bookId) => {
    if (!user) return;
    try {
      await remove(ref(db, `cart/${user.uid}/${bookId}`));
    } catch (error) {
      console.error("Error removing from cart:", error);
    }
  };

  const calculateCartTotal = () => {
    return cart.reduce(
      (sum, item) => sum + (item.askingPrice || item.estimatedValue || 0),
      0
    );
  };

  const handleCheckout = async () => {
    if (!user || cart.length === 0) return;

    const adminItems = cart.filter((item) => item.sellerType === "admin");
    const marketplaceItems = cart.filter((item) => item.sellerType !== "admin");

    const buildOrderPayload = (items, orderId, sellerType) => ({
      orderId,
      userId: user.uid,
      buyerEmail: user.email,
      items,
      total: items.reduce(
        (sum, item) => sum + (item.askingPrice || item.estimatedValue || 0),
        0
      ),
      createdAt: new Date().toISOString(),
      status: "pending",
      sellerType,
      orderType: sellerType === "admin" ? "admin" : "marketplace",
    });

    try {
      if (adminItems.length > 0) {
        const adminOrderId = `ORD-${Date.now()}`;
        const adminOrder = {
          ...buildOrderPayload(adminItems, adminOrderId, "admin"),
          requiresAdminReview: true,
        };
        await set(ref(db, `orders/${user.uid}/${adminOrderId}`), adminOrder);
      }

      if (marketplaceItems.length > 0) {
        const marketplaceOrderId = `MKT-${Date.now()}`;
        const marketplaceOrder = buildOrderPayload(
          marketplaceItems,
          marketplaceOrderId,
          "student"
        );
        await set(
          ref(db, `marketOrders/${user.uid}/${marketplaceOrderId}`),
          marketplaceOrder
        );

        const sellerIds = [
          ...new Set(
            marketplaceItems
              .map((item) => item.sellerId)
              .filter((sellerId) => !!sellerId)
          ),
        ];

        for (const sellerId of sellerIds) {
          const sellerItems = marketplaceItems.filter(
            (item) => item.sellerId === sellerId
          );
          const sellerOrder = {
            ...marketplaceOrder,
            items: sellerItems,
            total: sellerItems.reduce(
              (sum, item) =>
                sum + (item.askingPrice || item.estimatedValue || 0),
              0
            ),
          };

          await set(
            ref(db, `sellerOrders/${sellerId}/${marketplaceOrderId}`),
            sellerOrder
          );

          const notificationId = `NOTIF-${Date.now()}-${sellerId}`;
          await set(ref(db, `notifications/${sellerId}/${notificationId}`), {
            type: "new_order",
            orderId: marketplaceOrderId,
            message: `New order #${marketplaceOrderId} for your book(s)!`,
            buyerEmail: user.email,
            total: sellerOrder.total,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      }

      for (const item of cart) {
        await remove(ref(db, `cart/${user.uid}/${item.id}`));
      }
      setShowCartModal(false);
      setCheckoutMessage(
        "✅ Order placed successfully! Check your orders to track status."
      );
      setTimeout(() => setCheckoutMessage(""), 5000);
    } catch (error) {
      console.error("Checkout error:", error);
      setCheckoutMessage("❌ Failed to place order. Please try again.");
    }
  };

  const cancelOrder = async (order) => {
    if (!user) return;
    const isMarketplaceOrder =
      order.orderType === "marketplace" || order.sellerType === "student";

    try {
      if (isMarketplaceOrder) {
        await remove(ref(db, `marketOrders/${user.uid}/${order.orderId}`));

        const sellerIds = [
          ...new Set(
            order.items
              .map((item) => item.sellerId)
              .filter((sellerId) => !!sellerId)
          ),
        ];

        for (const sellerId of sellerIds) {
          await remove(ref(db, `sellerOrders/${sellerId}/${order.orderId}`));

          const notificationId = `NOTIF-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          await set(ref(db, `notifications/${sellerId}/${notificationId}`), {
            type: "order_cancelled",
            orderId: order.orderId,
            message: `Order #${order.orderId} was cancelled by the buyer.`,
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        await remove(ref(db, `orders/${user.uid}/${order.orderId}`));
      }

      setCheckoutMessage("🗑️ Order cancelled.");
      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Cancel order error:", error);
      setCheckoutMessage("❌ Failed to cancel order.");
      setTimeout(() => setCheckoutMessage(""), 3000);
    }
  };

  const addToFavorites = async (book) => {
    if (!user) return;
    try {
      const favItem = {
        id: book.id,
        title: book.title,
        author: book.author,
        askingPrice: book.askingPrice,
        estimatedValue: book.estimatedValue,
        image1Url: book.image1Url,
        sellerId: book.sellerId,
        addedAt: new Date().toISOString(),
      };
      await set(ref(db, `favorites/${user.uid}/${book.id}`), favItem);
      setCheckoutMessage("❤️ Added to wishlist!");
      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Error adding to favorites:", error);
    }
  };

  const handleAddBook = async (e) => {
    e.preventDefault();
    if (!user || !frontImage || !backImage) {
      alert("Please upload both front and back cover images");
      return;
    }

    try {
      setUploadingImages(true);
      const bookId = `BOOK-${Date.now()}`;
      const timestamp = Date.now();

      // Upload images
      const frontRef = storageRef(
        storage,
        `marketplace/${user.uid}/${timestamp}-front-${frontImage.name}`
      );
      const backRef = storageRef(
        storage,
        `marketplace/${user.uid}/${timestamp}-back-${backImage.name}`
      );

      await uploadBytes(frontRef, frontImage);
      await uploadBytes(backRef, backImage);

      const image1Url = await getDownloadURL(frontRef);
      const image2Url = await getDownloadURL(backRef);

      const bookData = {
        id: bookId,
        ...newBook,
        image1Url,
        image2Url,
        sellerId: user.uid,
        sellerEmail: user.email,
        sellerName: `${user.displayName || "User"}`,
        addedAt: new Date().toISOString(),
        status: "pending-approval",
      };

      // Save to pending approval queue instead of marketplace
      await set(ref(db, `adminPortal/pendingListings/${bookId}`), bookData);

      setCheckoutMessage(
        "✅ Book submitted for approval! An admin will review it shortly."
      );
      setShowAddBookModal(false);
      setNewBook({
        title: "",
        author: "",
        isbn: "",
        department: "GENED",
        condition: "good",
        askingPrice: "",
        estimatedValue: "",
        quantity: 1,
        description: "",
      });
      setFrontImage(null);
      setBackImage(null);

      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Error adding book:", error);
      setCheckoutMessage("❌ Failed to list book. Please try again.");
    } finally {
      setUploadingImages(false);
    }
  };

  const handleDeleteBook = async (bookId) => {
    if (!user || !confirm("Are you sure you want to delete this book?")) return;

    try {
      await remove(ref(db, `marketplace/${bookId}`));
      setCheckoutMessage("✅ Book deleted successfully!");
      setShowMyBooksModal(false);
      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Error deleting book:", error);
      setCheckoutMessage("❌ Failed to delete book. Please try again.");
    }
  };

  const handleEditBook = async (bookId, updatedFields) => {
    if (!user) return;

    try {
      setUploadingImages(true);
      let image1Url = editingBook.image1Url;
      let image2Url = editingBook.image2Url;

      // Upload new images if provided
      if (frontImage) {
        const timestamp = Date.now();
        const frontRef = storageRef(
          storage,
          `marketplace/${user.uid}/${timestamp}-front-${frontImage.name}`
        );
        await uploadBytes(frontRef, frontImage);
        image1Url = await getDownloadURL(frontRef);
      }

      if (backImage) {
        const timestamp = Date.now();
        const backRef = storageRef(
          storage,
          `marketplace/${user.uid}/${timestamp}-back-${backImage.name}`
        );
        await uploadBytes(backRef, backImage);
        image2Url = await getDownloadURL(backRef);
      }

      const updatedBookData = {
        ...editingBook,
        ...updatedFields,
        updatedAt: new Date().toISOString(),
        ...(image1Url && { image1Url }),
        ...(image2Url && { image2Url }),
      };

      await set(ref(db, `marketplace/${editingBook.id}`), updatedBookData);

      setCheckoutMessage("✅ Book updated successfully!");
      setShowEditBookModal(false);
      setEditingBook(null);
      setFrontImage(null);
      setBackImage(null);

      setTimeout(() => setCheckoutMessage(""), 3000);
    } catch (error) {
      console.error("Error updating book:", error);
      setCheckoutMessage("❌ Failed to update book. Please try again.");
    } finally {
      setUploadingImages(false);
    }
  };

  const handleSendMessage = async () => {
    if (!user || !chatWith || (!newMessage.trim() && !chatImage)) return;
    if (!chatWith.sellerId) {
      alert("Please select a user to message");
      return;
    }

    try {
      setUploadingChatImage(true);
      const messageId = `MSG-${Date.now()}`;
      const chatId = [user.uid, chatWith.sellerId].sort().join("_");

      let imageUrl = null;
      if (chatImage) {
        const timestamp = Date.now();
        const fileName = `${timestamp}_${chatImage.name}`;
        const imageRef = storageRef(storage, `chats/${chatId}/${fileName}`);
        await uploadBytes(imageRef, chatImage);
        imageUrl = await getDownloadURL(imageRef);
      }

      const messageData = {
        id: messageId,
        chatId,
        senderId: user.uid,
        receiverId: chatWith.sellerId,
        message: newMessage.trim(),
        timestamp: new Date().toISOString(),
        ...(imageUrl && { imageUrl }),
      };

      await set(ref(db, `chats/${chatId}/${messageId}`), messageData);
      setNewMessage("");
      setChatImage(null);
    } catch (error) {
      console.error("Error sending message:", error);
    } finally {
      setUploadingChatImage(false);
    }
  };

  const handleChatReportSubmit = async () => {
    const selectedReasons = Object.keys(chatReportReasons).filter(
      (key) => chatReportReasons[key]
    );

    if (selectedReasons.length === 0 && !customChatReport.trim()) {
      alert("Please select at least one reason or provide a custom report");
      return;
    }

    try {
      const reportId = `REPORT-${Date.now()}`;
      const reportData = {
        reportId,
        reportedUserId: chatWith?.sellerId,
        reportedByUserId: user?.uid,
        reportedByEmail: user?.email,
        reasons: selectedReasons,
        customMessage: customChatReport,
        timestamp: new Date().toISOString(),
        status: "pending",
      };

      await set(ref(db, `reports/${reportId}`), reportData);

      alert(
        "✅ Report submitted successfully. Thank you for helping keep our community safe."
      );
      setShowChatReportModal(false);
      setChatReportReasons({
        spam: false,
        inappropriate: false,
        scam: false,
        harassment: false,
        fake: false,
      });
      setCustomChatReport("");
    } catch (error) {
      console.error("Error submitting report:", error);
      alert("❌ Failed to submit report. Please try again.");
    }
  };

  const openChat = (book) => {
    if (!user || book.sellerId === user.uid) return;
    setChatWith(book);
    setShowChatModal(true);

    // Load messages
    const chatId = [user.uid, book.sellerId].sort().join("_");
    const chatRef = ref(db, `chats/${chatId}`);
    onValue(chatRef, (snapshot) => {
      const data = snapshot.val();
      const msgs = data
        ? Object.values(data).sort(
            (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
          )
        : [];
      setMessages(msgs);
    });
  };

  const openChatWithPartner = (partnerId, fallback = {}) => {
    if (!user || !partnerId) return;

    const otherUser = allUsers.find((u) => u.uid === partnerId);
    const partnerProfile = otherUser
      ? {
          sellerId: otherUser.uid,
          sellerEmail: otherUser.email || "Unavailable user",
          sellerName:
            `${otherUser.firstName ?? ""} ${otherUser.lastName ?? ""}`.trim() ||
            otherUser.email ||
            "User",
          profileImage: otherUser.profileImageUrl || null,
          unavailable: false,
        }
      : {
          sellerId: partnerId,
          sellerEmail: fallback.email || "Unavailable user",
          sellerName: fallback.name || "Unavailable user",
          profileImage: fallback.profileImage || null,
          unavailable: true,
        };

    setChatWith(partnerProfile);
    setShowChatModal(true);

    // Load messages even if the other user account is gone
    const chatId = [user.uid, partnerId].sort().join("_");
    const chatRef = ref(db, `chats/${chatId}`);
    onValue(chatRef, (snapshot) => {
      const data = snapshot.val();
      const msgs = data
        ? Object.values(data).sort(
            (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
          )
        : [];
      setMessages(msgs);
    });
  };

  const openChatWithUser = (userData) => {
    if (!user || userData.uid === user.uid) return;
    openChatWithPartner(userData.uid, {
      name: `${userData.firstName} ${userData.lastName}`.trim() || "User",
      email: userData.email,
      profileImage: userData.profileImageUrl || null,
    });
    setShowUsersModal(false);
  };

  const viewProfile = (userId) => {
    setSelectedSeller(userId);
    setShowSellerProfileModal(true);
  };

  useEffect(() => {
    // Load both admin books and marketplace books
    const adminBooksRef = ref(db, BOOKS_PATH);
    const marketplaceBooksRef = ref(db, "marketplace");

    let adminSnapshot = null;
    let marketplaceSnapshot = null;
    let hasError = false;

    const mergeBooks = () => {
      const adminBooks = normalizeBooks(adminSnapshot);
      const marketBooks = ensureArray(marketplaceSnapshot)
        .map(normalizeBookEntry)
        .filter((book) => book.listingStatus !== "archived"); // Hide archived listings
      setBooks([...adminBooks, ...marketBooks]);
      setIsLoading(false);
      if (hasError) {
        setError("");
        hasError = false;
      }
    };

    const handleError = (firebaseError) => {
      console.error("Failed to load books", firebaseError);
      setError("Unable to load marketplace. Please check your connection.");
      setIsLoading(false);
      hasError = true;
    };

    const unsubAdmin = onValue(
      adminBooksRef,
      (snapshot) => {
        adminSnapshot = snapshot.val();
        mergeBooks();
      },
      handleError
    );

    const unsubMarketplace = onValue(
      marketplaceBooksRef,
      (snapshot) => {
        marketplaceSnapshot = snapshot.val();
        mergeBooks();
      },
      handleError
    );

    return () => {
      unsubAdmin();
      unsubMarketplace();
    };
  }, []);

  const filteredBooks = useMemo(() => {
    return books
      .filter((book) => {
        // Tab filter: admin books (no sellerId) or pre-owned (has sellerId)
        if (activeTab === "admin") {
          return !book.sellerId;
        } else if (activeTab === "preowned") {
          // Show all pre-owned books (including user's own listings)
          return !!book.sellerId;
        }
        return true;
      })
      .filter((book) => {
        if (!activeCategory) return true;
        const matchCodes = CATEGORY_FILTERS.find(
          (category) => category.id === activeCategory
        )?.codes;
        if (!matchCodes?.length) {
          return true;
        }
        return matchCodes.includes(book.department);
      })
      .filter((book) => {
        if (!searchTerm.trim()) return true;
        const query = searchTerm.trim().toLowerCase();
        return (
          book.title.toLowerCase().includes(query) ||
          (book.author ?? "").toLowerCase().includes(query) ||
          (book.isbn ?? "").toLowerCase().includes(query)
        );
      });
  }, [books, activeTab, activeCategory, searchTerm]);

  const sidebarBooks = useMemo(() => {
    if (activeTab === "admin") return books.filter((b) => !b.sellerId);
    if (activeTab === "preowned") return books.filter((b) => !!b.sellerId);
    return books;
  }, [books, activeTab]);

  const heroStats = useMemo(() => {
    const totalDepartments = new Set(books.map((book) => book.department)).size;
    const preOwnedCount = books.filter((book) => !!book.sellerId).length;
    return {
      totalBooks: books.length,
      totalDepartments,
      preOwnedCount,
    };
  }, [books]);

  const pendingOrdersCount = useMemo(() => {
    return orders.filter((order) => order.status === "pending").length;
  }, [orders]);

  const currentMember = useMemo(() => {
    if (!user) return null;
    return allUsers.find((member) => member.uid === user.uid) ?? null;
  }, [allUsers, user]);

  const profileInitials = useMemo(() => {
    if (currentMember) {
      const first = currentMember.firstName?.[0] ?? "";
      const last = currentMember.lastName?.[0] ?? "";
      const initials = `${first}${last}`.trim();
      return initials ? initials.toUpperCase() : "👤";
    }
    const emailInitial = user?.email?.[0];
    return emailInitial ? emailInitial.toUpperCase() : "👤";
  }, [currentMember, user]);

  const renderStatusMessage = () => {
    if (error) {
      return (
        <div className="rounded-2xl border-2 border-red-300/50 bg-red-50 px-5 py-4 text-sm text-red-700 flex items-center gap-3">
          <span className="text-lg">⚠️</span>
          <span>{error}</span>
        </div>
      );
    }
    if (isLoading) {
      return (
        <div className="rounded-2xl border-2 border-[#b0c4b2]/50 bg-[#b0c4b2]/10 px-5 py-4 text-sm text-[#11302b] flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#b0c4b2] border-t-[#11302b]"></div>
          <span>Loading books from database...</span>
        </div>
      );
    }
    if (!filteredBooks.length) {
      return (
        <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center">
          <div className="text-4xl mb-3">📚</div>
          <p className="text-gray-600 font-medium">No books found</p>
          <p className="text-sm text-gray-500 mt-1">
            Try adjusting your filters or search terms
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex min-h-screen bg-linear-to-br from-[#f8faf8] via-white to-[#e8f0e8]">
      <aside className="flex w-72 flex-col border-r border-[#b0c4b2]/30 bg-linear-to-b from-[#11302b] to-[#0d251f] text-white shadow-2xl">
        <div className="border-b border-white/10 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg overflow-hidden shrink-0">
              <img
                src="/imgs/Logo.png"
                alt="Accounte Logo"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#b0c4b2]">
                Accounté
              </p>
              <p className="text-lg font-bold text-white">Marketplace</p>
            </div>
          </div>
        </div>
        <div className="flex-1 px-6 py-5 text-sm">
          <p className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#b0c4b2]">
            <span className="text-base">🏠</span> Categories
          </p>
          <ul className="space-y-2">
            {CATEGORY_FILTERS.map((category) => (
              <li key={category.id}>
                <button
                  type="button"
                  onClick={() =>
                    setActiveCategory(
                      activeCategory === category.id ? null : category.id
                    )
                  }
                  className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                    activeCategory === category.id
                      ? "bg-white text-[#11302b] shadow-lg"
                      : "text-white hover:bg-white/10"
                  }`}
                >
                  <span>{category.label}</span>
                  <span
                    className={`text-xs font-bold ${
                      activeCategory === category.id
                        ? "text-[#11302b]"
                        : "text-[#b0c4b2]"
                    }`}
                  >
                    {
                      sidebarBooks.filter((book) =>
                        category.codes.includes(book.department)
                      ).length
                    }
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-8 rounded-2xl border border-[#b0c4b2]/30 bg-white/10 p-5">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <span className="text-lg">📚</span> Sell Your Books
            </p>
            <p className="text-sm text-[#b0c4b2] leading-relaxed">
              List your used textbooks and connect with buyers.
            </p>
            <button
              type="button"
              onClick={() => setShowAddBookModal(true)}
              className="mt-4 w-full rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#11302b] shadow-lg transition hover:shadow-xl hover:scale-105"
            >
              📚 Sell Your Book
            </button>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#11302b] shadow-lg transition hover:shadow-xl hover:scale-105 flex items-center justify-center gap-2"
            >
              <span className="text-lg">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                >
                  <path
                    fill="#000"
                    fillRule="evenodd"
                    d="M16.125 12a.75.75 0 0 0-.75-.75H4.402l1.961-1.68a.75.75 0 1 0-.976-1.14l-3.5 3a.75.75 0 0 0 0 1.14l3.5 3a.75.75 0 1 0 .976-1.14l-1.96-1.68h10.972a.75.75 0 0 0 .75-.75"
                    clipRule="evenodd"
                  />
                  <path
                    fill="#000"
                    d="M9.375 8c0 .702 0 1.053.169 1.306a1 1 0 0 0 .275.275c.253.169.604.169 1.306.169h4.25a2.25 2.25 0 0 1 0 4.5h-4.25c-.702 0-1.053 0-1.306.168a1 1 0 0 0-.275.276c-.169.253-.169.604-.169 1.306c0 2.828 0 4.243.879 5.121c.878.879 2.292.879 5.12.879h1c2.83 0 4.243 0 5.122-.879c.879-.878.879-2.293.879-5.121V8c0-2.828 0-4.243-.879-5.121S19.203 2 16.375 2h-1c-2.829 0-4.243 0-5.121.879c-.879.878-.879 2.293-.879 5.121"
                  />
                </svg>
              </span>
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="border-b border-gray-200 bg-white/80 px-8 py-5 backdrop-blur-md shadow-sm">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-60">
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search books, authors, ISBN..."
                className="w-full rounded-2xl border-2 border-[#b0c4b2]/50 bg-white px-5 py-3 pr-12 text-sm text-gray-900 placeholder-gray-400 transition focus:border-[#56806d] focus:outline-none focus:ring-4 focus:ring-[#56806d]/20"
              />
              <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-gray-400">
                🔍
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowProfileMenu(true)}
                className="flex h-11 items-center gap-3 rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="My Profile"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#56806d] text-white text-sm font-bold overflow-hidden">
                  {currentMember?.profileImageUrl ? (
                    <img
                      src={currentMember.profileImageUrl}
                      alt="Your profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    profileInitials
                  )}
                </span>
                <span className="hidden sm:inline truncate">
                  {currentMember
                    ? `${currentMember.firstName} ${currentMember.lastName}`
                    : "Profile"}
                </span>
              </button>
              <button
                onClick={() => setShowFavoritesModal(true)}
                type="button"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white text-lg transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="Wishlist"
              >
                <span aria-hidden>❤️</span>
                {favoritesCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white font-bold">
                    {favoritesCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowCartModal(true)}
                type="button"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white text-lg transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="Cart"
              >
                <span aria-hidden>🛒</span>
                {cartCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#11302b] text-xs text-white font-bold">
                    {cartCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowOrdersModal(true)}
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white text-lg transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="My Orders"
              >
                <span aria-hidden>📦</span>
                {pendingOrdersCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-yellow-500 text-xs text-white font-bold">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowSellerOrdersModal(true)}
                type="button"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white text-lg transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="Seller Orders"
              >
                <span aria-hidden>🎓</span>
                {sellerOrders.filter((o) => o.status === "pending").length >
                  0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white font-bold">
                    {sellerOrders.filter((o) => o.status === "pending").length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowNotificationsModal(true)}
                type="button"
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white text-lg transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50"
                title="Notifications"
              >
                <span aria-hidden>🔔</span>
                {notifications.filter((n) => !n.read).length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white font-bold animate-pulse">
                    {notifications.filter((n) => !n.read).length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowMyBooksModal(true)}
                type="button"
                className="relative flex h-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50 gap-2"
                title="My Books"
              >
                <span className="text-lg">📖</span>
                <span className="hidden sm:inline">My Books</span>
                {myBooks.length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-xs text-white font-bold">
                    {myBooks.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  if (activeChats.length > 0) {
                    const chatWithExistingUser = activeChats.find((chat) =>
                      allUsers.some((u) => u.uid === chat.otherUserId)
                    );
                    const chatToOpen = chatWithExistingUser || activeChats[0];
                    openChatWithPartner(chatToOpen.otherUserId, {
                      name: "Unavailable user",
                      email: "Unavailable user",
                    });
                  } else {
                    setShowChatModal(true);
                    setChatWith({
                      sellerName: "No conversations",
                      sellerEmail: "",
                      sellerId: null,
                      profileImage: null,
                    });
                  }
                }}
                type="button"
                className="relative flex h-11 items-center justify-center rounded-xl border-2 border-[#b0c4b2]/50 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-[#b0c4b2]/20 hover:border-[#56806d]/50 gap-2"
                title="Messages"
              >
                <span className="text-lg">💬</span>
                <span className="hidden sm:inline">Messages</span>
                {activeChats.length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-xs text-white font-bold">
                    {activeChats.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-8 py-10">
          <section className="rounded-3xl bg-linear-to-r from-[#11302b] via-[#1a4a40] to-[#56806d] p-10 shadow-2xl shadow-[#11302b]/30">
            <div className="flex flex-wrap items-center gap-8">
              <div className="flex-1 min-w-60 space-y-4">
                <p className="text-sm font-semibold uppercase tracking-wider text-white/70">
                  Welcome to Accounté
                </p>
                <h1 className="text-4xl font-bold text-white">
                  OOPS! "Click. Trade. Learn."
                </h1>
                <p className="text-base text-white/90 leading-relaxed">
                  Discover textbooks from every department. Browse snew
                  arrivals, pre-owned deals, and connect with fellow students.
                </p>
                <div className="flex flex-wrap gap-6 mt-6">
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-white/70">
                      Total Books
                    </p>
                    <p className="text-3xl font-bold text-white mt-1">
                      {heroStats.totalBooks}
                    </p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-white/70">
                      Departments
                    </p>
                    <p className="text-3xl font-bold text-white mt-1">
                      {heroStats.totalDepartments}
                    </p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-white/70">
                      Pre-owned
                    </p>
                    <p className="text-3xl font-bold text-white mt-1">
                      {heroStats.preOwnedCount}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex h-44 w-44 items-center justify-center rounded-3xl bg-white/20 backdrop-blur-sm text-6xl shadow-2xl">
                📚
              </div>
            </div>
          </section>

          <div className="mt-8 space-y-6">
            {renderStatusMessage()}

            {/* Tab Switcher */}
            <div className="flex gap-3 border-b-2 border-gray-200">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("admin");
                  setActiveCategory(null);
                }}
                className={`px-6 py-3 text-sm font-semibold transition relative ${
                  activeTab === "admin"
                    ? "text-[#11302b]"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <span className="flex items-center gap-2">
                  📚 Admin Books
                  <span className="text-xs bg-[#b0c4b2]/30 px-2 py-0.5 rounded-full">
                    {books.filter((b) => !b.sellerId).length}
                  </span>
                </span>
                {activeTab === "admin" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#11302b]"></div>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("preowned");
                  setActiveCategory(null);
                }}
                className={`px-6 py-3 text-sm font-semibold transition relative ${
                  activeTab === "preowned"
                    ? "text-[#11302b]"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <span className="flex items-center gap-2">
                  🎒 Pre-Owned Books
                  <span className="text-xs bg-[#b0c4b2]/30 px-2 py-0.5 rounded-full">
                    {books.filter((b) => b.sellerId).length}
                  </span>
                </span>
                {activeTab === "preowned" && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#11302b]"></div>
                )}
              </button>
            </div>

            {!error && !isLoading && filteredBooks.length > 0 && (
              <section>
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {activeTab === "admin"
                        ? "Admin Books"
                        : "Pre-Owned Books"}
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Showing {filteredBooks.length}{" "}
                      {filteredBooks.length === 1 ? "book" : "books"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory(null);
                      setSearchTerm("");
                    }}
                    className="text-sm font-semibold text-[#56806d] hover:text-[#11302b] transition"
                  >
                    Clear filters
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {filteredBooks.map((book) => (
                    <article
                      key={book.id}
                      className="group flex flex-col rounded-xl border border-[#b0c4b2]/30 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#11302b]/10 hover:border-[#56806d]/50"
                    >
                      <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-lg bg-linear-to-br from-gray-100 to-gray-200">
                        {book.image1Url ? (
                          <img
                            src={book.image1Url}
                            alt={book.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-4xl">
                            📘
                          </div>
                        )}
                        {book.quantity <= 2 && (
                          <span className="absolute left-2 top-2 rounded-full bg-red-500 px-2 py-1 text-[10px] font-bold text-white shadow-md">
                            Low Stock
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToFavorites(book);
                          }}
                          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md text-sm transition hover:scale-110 active:scale-95"
                          title="Add to favorites"
                        >
                          {favorites.some((fav) => fav.id === book.id)
                            ? "❤️"
                            : "🤍"}
                        </button>
                      </div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#56806d]">
                        {departmentLabel(book.department)}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-sm font-bold text-gray-900 leading-tight">
                        {book.title}
                      </h3>
                      <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">
                        {book.author || "Unknown author"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1">
                        <span className="rounded-full bg-[#b0c4b2]/30 px-2 py-0.5 text-[10px] font-semibold text-[#11302b]">
                          {book.condition}
                        </span>
                        {book.isbn && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                            ISBN
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-medium text-gray-500">
                            Price
                          </p>
                          <p className="text-base font-bold text-[#11302b]">
                            {formatPeso(
                              book.askingPrice || book.estimatedValue
                            )}
                          </p>
                        </div>
                        <span className="rounded-md bg-gray-100 px-2 py-1 text-[10px] font-semibold text-gray-700">
                          Qty: {book.quantity}
                        </span>
                      </div>

                      {book.sellerId && (
                        <div className="mt-2 pt-2 border-t border-gray-200">
                          <p className="text-[10px] text-gray-500 mb-1">
                            Sold by:
                          </p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              viewProfile(book.sellerId);
                            }}
                            className="w-full flex items-center gap-2 p-1.5 rounded-md bg-gray-50 hover:bg-gray-100 transition text-left"
                          >
                            <div className="h-6 w-6 rounded-full bg-[#56806d] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {(() => {
                                const seller = allUsers.find(
                                  (u) => u.uid === book.sellerId
                                );
                                return seller
                                  ? `${seller.firstName?.[0] || ""}${
                                      seller.lastName?.[0] || ""
                                    }`
                                  : "?";
                              })()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-gray-900 truncate">
                                {(() => {
                                  const seller = allUsers.find(
                                    (u) => u.uid === book.sellerId
                                  );
                                  return seller
                                    ? `${seller.firstName} ${seller.lastName}`
                                    : "Unknown Seller";
                                })()}
                              </p>
                            </div>
                            <span className="text-gray-400 text-xs">→</span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedBook(book)}
                        className="mt-3 w-full rounded-lg bg-linear-to-r from-[#11302b] to-[#1a4a40] px-3 py-2 text-xs font-semibold text-white shadow-md shadow-[#11302b]/20 transition hover:shadow-lg hover:scale-[1.02] active:scale-95"
                      >
                        View Details
                      </button>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>

        <BookDetailModal
          book={selectedBook}
          onClose={() => setSelectedBook(null)}
          onAddToCart={addToCart}
          onAddToFavorites={addToFavorites}
          isFavorite={
            selectedBook
              ? favorites.some((fav) => fav.id === selectedBook.id)
              : false
          }
          openChat={openChat}
          onViewProfile={viewProfile}
          currentUser={user}
        />

        {/* Checkout Message */}
        {checkoutMessage && (
          <div className="fixed top-6 right-6 z-50 rounded-2xl bg-white px-6 py-4 shadow-2xl border-2 border-[#56806d]/40 animate-slideDown">
            <p className="text-sm font-semibold text-gray-900">
              {checkoutMessage}
            </p>
          </div>
        )}

        <CartModal
          isOpen={showCartModal}
          cart={cart}
          onClose={() => setShowCartModal(false)}
          onRemove={removeFromCart}
          onCheckout={handleCheckout}
          total={calculateCartTotal()}
        />

        <FavoritesModal
          isOpen={showFavoritesModal}
          favorites={favorites}
          onClose={() => setShowFavoritesModal(false)}
          onSelectBook={(book) => {
            setSelectedBook(book);
            setShowFavoritesModal(false);
          }}
        />

        <AddBookModal
          isOpen={showAddBookModal}
          onClose={() => setShowAddBookModal(false)}
          newBook={newBook}
          setNewBook={setNewBook}
          onSubmit={handleAddBook}
          frontImage={frontImage}
          setFrontImage={setFrontImage}
          backImage={backImage}
          setBackImage={setBackImage}
          uploadingImages={uploadingImages}
        />

        {/* Chat Modal - Messenger Style */}
        {showChatModal && chatWith && (
          <div className="fixed inset-0 z-50 flex bg-[#0a0a0a]">
            {/* Left Sidebar - Conversations List */}
            <div className="w-80 bg-[#1c1c1c] border-r border-gray-800 flex flex-col">
              {/* Current User Profile Section */}
              <div className="p-4 border-b border-gray-800 bg-[#1c1c1c]">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-[#56806d] flex items-center justify-center text-white font-bold overflow-hidden">
                    {currentMember?.profileImageUrl ? (
                      <img
                        src={currentMember.profileImageUrl}
                        alt="Your profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      profileInitials
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm truncate">
                      {currentMember
                        ? `${currentMember.firstName} ${currentMember.lastName}`
                        : "User"}
                    </p>
                    <p className="text-gray-400 text-xs truncate">
                      {user?.email}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setShowChatModal(false);
                      setShowProfileMenu(true);
                    }}
                    className="text-gray-400 hover:text-white transition text-xs"
                    title="View Profile"
                  >
                    Profile
                  </button>
                </div>
              </div>

              <div className="p-4 border-b border-gray-800">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-white text-xl font-bold">Chats</h2>
                  <button
                    onClick={() => setShowChatModal(false)}
                    className="text-gray-400 hover:text-white transition"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search Messenger"
                    className="w-full bg-[#2c2c2c] text-white text-sm rounded-full px-4 py-2 placeholder-gray-500 focus:outline-none"
                  />
                  <svg
                    className="w-4 h-4 absolute right-3 top-2.5 text-gray-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {activeChats.map((chat) => {
                  const otherUser = allUsers.find(
                    (u) => u.uid === chat.otherUserId
                  );
                  const isActive = chat.otherUserId === chatWith?.sellerId;
                  const displayName = otherUser
                    ? `${otherUser.firstName} ${otherUser.lastName}`
                    : "Unavailable user";
                  const displayInitials = otherUser
                    ? `${otherUser.firstName?.[0] ?? ""}${
                        otherUser.lastName?.[0] ?? ""
                      }`
                    : "✖";

                  return (
                    <button
                      key={chat.chatId}
                      onClick={() =>
                        openChatWithPartner(chat.otherUserId, {
                          name: "Unavailable user",
                          email: "Unavailable user",
                        })
                      }
                      className={`w-full flex items-center gap-3 p-3 hover:bg-[#2c2c2c] transition ${
                        isActive ? "bg-[#2c2c2c]" : ""
                      }`}
                    >
                      <div className="relative">
                        <div className="w-14 h-14 rounded-full bg-[#56806d] flex items-center justify-center text-white font-bold text-lg overflow-hidden">
                          {otherUser?.profileImageUrl ? (
                            <img
                              src={otherUser.profileImageUrl}
                              alt={displayName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            displayInitials
                          )}
                        </div>
                        <div
                          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-[#1c1c1c] ${
                            otherUser ? "bg-green-500" : "bg-gray-500"
                          }`}
                        ></div>
                      </div>
                      <div className="flex-1 text-left min-w-0">
                        <p className="text-white font-semibold text-sm truncate">
                          {displayName}
                        </p>
                        <p className="text-gray-400 text-xs truncate">
                          {chat.lastMessage?.message || "Start chatting"}
                        </p>
                        {!otherUser && (
                          <span className="text-[10px] text-gray-500">
                            Unavailable
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Main Chat Area */}
            <div className="flex-1 flex flex-col bg-[#0a0a0a]">
              {/* Chat Header */}
              <div className="bg-[#1c1c1c] border-b border-gray-800 px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-[#56806d] flex items-center justify-center text-white font-bold overflow-hidden">
                      {chatWith.profileImage ? (
                        <img
                          src={chatWith.profileImage}
                          alt={chatWith.sellerName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        chatWith.sellerName
                          ?.split(" ")
                          .map((n) => n[0])
                          .join("") || "U"
                      )}
                    </div>
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-[#1c1c1c]"></div>
                  </div>
                  <div>
                    <h3 className="text-white font-semibold">
                      {chatWith.sellerName || "User"}
                    </h3>
                    <p className="text-gray-400 text-xs">
                      🔒 End-to-end encrypted
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowChatReportModal(true)}
                    className="text-red-500 hover:bg-[#2c2c2c] px-4 py-2 rounded-full transition font-semibold text-sm flex items-center gap-2"
                  >
                    <span>🚩</span>
                    Report
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-6 space-y-2">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full">
                    <div className="w-20 h-20 rounded-full bg-[#2c2c2c] flex items-center justify-center mb-4">
                      <svg
                        className="w-10 h-10 text-gray-600"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-2.21 0-4 1.79-4 4h2c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2h-1v2h1c1.66 0 3-1.34 3-3s-1.34-3-3-3z" />
                      </svg>
                    </div>
                    <p className="text-gray-400 text-sm">No messages yet</p>
                    <p className="text-gray-600 text-xs mt-1">
                      Start the conversation
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isSent = msg.senderId === user?.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${
                          isSent ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isSent && (
                          <div className="w-7 h-7 rounded-full bg-[#56806d] flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {chatWith.sellerName
                              ?.split(" ")
                              .map((n) => n[0])
                              .join("") || "U"}
                          </div>
                        )}
                        <div
                          className={`max-w-md ${
                            isSent ? "items-end" : "items-start"
                          } flex flex-col`}
                        >
                          {msg.imageUrl && (
                            <div className="mb-1">
                              <img
                                src={msg.imageUrl}
                                alt="Sent image"
                                className="rounded-2xl max-w-xs max-h-96 object-cover cursor-pointer hover:opacity-90 transition"
                                onClick={() =>
                                  window.open(msg.imageUrl, "_blank")
                                }
                              />
                            </div>
                          )}
                          {msg.message && (
                            <div
                              className={`rounded-3xl px-4 py-2.5 ${
                                isSent
                                  ? "bg-[#0084ff] text-white"
                                  : "bg-[#2c2c2c] text-white"
                              }`}
                            >
                              <p className="text-sm leading-relaxed">
                                {msg.message}
                              </p>
                            </div>
                          )}
                          <p className="text-xs text-gray-500 mt-1 px-2">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Input Area */}
              <div className="bg-[#1c1c1c] border-t border-gray-800 p-4">
                {chatImage && (
                  <div className="mb-3 flex items-center gap-2 bg-[#2c2c2c] p-2 rounded-xl">
                    <img
                      src={URL.createObjectURL(chatImage)}
                      alt="Preview"
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                    <span className="text-white text-sm flex-1 truncate">
                      {chatImage.name}
                    </span>
                    <button
                      onClick={() => setChatImage(null)}
                      className="text-gray-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer text-[#0084ff] hover:bg-[#2c2c2c] p-2 rounded-full transition">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setChatImage(e.target.files[0])}
                      className="hidden"
                    />
                    <svg
                      className="w-6 h-6"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
                    </svg>
                  </label>
                  <button className="text-[#0084ff] hover:bg-[#2c2c2c] p-2 rounded-full transition">
                    <svg
                      className="w-6 h-6"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z" />
                    </svg>
                  </button>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Aa"
                    disabled={uploadingChatImage}
                    className="flex-1 bg-[#2c2c2c] text-white rounded-full px-4 py-2.5 text-sm placeholder-gray-500 focus:outline-none disabled:opacity-50"
                  />
                  {(newMessage.trim() || chatImage) && (
                    <button
                      onClick={handleSendMessage}
                      disabled={uploadingChatImage}
                      className="text-[#0084ff] hover:scale-110 transition disabled:opacity-50"
                    >
                      <svg
                        className="w-6 h-6"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right Sidebar - Chat Info */}
            <div className="w-80 bg-[#1c1c1c] border-l border-gray-800 p-4 overflow-y-auto">
              <div className="text-center mb-6">
                <div className="w-20 h-20 mx-auto rounded-full bg-[#56806d] flex items-center justify-center text-white font-bold text-2xl mb-3 overflow-hidden">
                  {chatWith.profileImage ? (
                    <img
                      src={chatWith.profileImage}
                      alt={chatWith.sellerName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    chatWith.sellerName
                      ?.split(" ")
                      .map((n) => n[0])
                      .join("") || "U"
                  )}
                </div>
                <h3 className="text-white font-bold text-lg">
                  {chatWith.sellerName || "User"}
                </h3>
                <p className="text-gray-400 text-sm">{chatWith.sellerEmail}</p>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => {
                    const otherUser = allUsers.find(
                      (u) => u.uid === chatWith.sellerId
                    );
                    if (otherUser) {
                      setShowChatModal(false);
                      viewProfile(otherUser.uid);
                    }
                  }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[#2c2c2c] transition"
                >
                  <div className="w-10 h-10 rounded-full bg-[#2c2c2c] flex items-center justify-center">
                    <svg
                      className="w-5 h-5 text-white"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                    </svg>
                  </div>
                  <span className="text-white text-sm font-medium">
                    Profile
                  </span>
                </button>
              </div>
            </div>

            {/* Chat Report Modal */}
            {showChatReportModal && (
              <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-[#1c1c1c] rounded-3xl p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto border border-gray-800">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-white">
                      Report User
                    </h2>
                    <button
                      onClick={() => setShowChatReportModal(false)}
                      className="text-gray-400 hover:text-white text-2xl"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="mb-6">
                    <p className="text-gray-400 mb-4">
                      Report {chatWith?.sellerName || "this user"}
                    </p>

                    <div className="space-y-3">
                      <label className="flex items-center gap-3 p-3 border-2 border-gray-700 rounded-xl hover:bg-[#2c2c2c] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatReportReasons.spam}
                          onChange={(e) =>
                            setChatReportReasons({
                              ...chatReportReasons,
                              spam: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                        />
                        <span className="font-medium text-white">
                          Spam or misleading
                        </span>
                      </label>

                      <label className="flex items-center gap-3 p-3 border-2 border-gray-700 rounded-xl hover:bg-[#2c2c2c] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatReportReasons.inappropriate}
                          onChange={(e) =>
                            setChatReportReasons({
                              ...chatReportReasons,
                              inappropriate: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                        />
                        <span className="font-medium text-white">
                          Inappropriate content
                        </span>
                      </label>

                      <label className="flex items-center gap-3 p-3 border-2 border-gray-700 rounded-xl hover:bg-[#2c2c2c] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatReportReasons.scam}
                          onChange={(e) =>
                            setChatReportReasons({
                              ...chatReportReasons,
                              scam: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                        />
                        <span className="font-medium text-white">
                          Scam or fraud
                        </span>
                      </label>

                      <label className="flex items-center gap-3 p-3 border-2 border-gray-700 rounded-xl hover:bg-[#2c2c2c] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatReportReasons.harassment}
                          onChange={(e) =>
                            setChatReportReasons({
                              ...chatReportReasons,
                              harassment: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                        />
                        <span className="font-medium text-white">
                          Harassment or bullying
                        </span>
                      </label>

                      <label className="flex items-center gap-3 p-3 border-2 border-gray-700 rounded-xl hover:bg-[#2c2c2c] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatReportReasons.fake}
                          onChange={(e) =>
                            setChatReportReasons({
                              ...chatReportReasons,
                              fake: e.target.checked,
                            })
                          }
                          className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                        />
                        <span className="font-medium text-white">
                          Fake profile or impersonation
                        </span>
                      </label>
                    </div>
                  </div>

                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Additional details (optional)
                    </label>
                    <textarea
                      value={customChatReport}
                      onChange={(e) => setCustomChatReport(e.target.value)}
                      placeholder="Provide any additional information about your report..."
                      className="w-full p-4 bg-[#2c2c2c] border-2 border-gray-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#56806d] focus:border-transparent resize-none text-white placeholder-gray-500"
                      rows="4"
                    />
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowChatReportModal(false)}
                      className="flex-1 px-6 py-3 border-2 border-gray-700 text-white rounded-xl font-semibold hover:bg-[#2c2c2c] transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleChatReportSubmit}
                      className="flex-1 px-6 py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition"
                    >
                      Submit Report
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Orders Modal */}
        <BuyerOrdersModal
          isOpen={showOrdersModal}
          orders={orders}
          onClose={() => setShowOrdersModal(false)}
          onCancelOrder={cancelOrder}
        />

        {/* My Books Modal */}
        {showMyBooksModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => setShowMyBooksModal(false)}
          >
            <div
              className="w-full max-w-5xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 bg-linear-to-r from-[#11302b] to-[#1a4a40] p-6 flex justify-between items-center rounded-t-3xl">
                <div>
                  <h2 className="text-2xl font-bold text-white">My Books</h2>
                  <p className="text-white/70 text-sm mt-1">
                    Manage your book listings
                  </p>
                </div>
                <button
                  onClick={() => setShowMyBooksModal(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30"
                >
                  ✕
                </button>
              </div>

              <div className="p-6">
                {myBooks.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 px-6 py-12 text-center">
                    <div className="text-4xl mb-3">📚</div>
                    <p className="text-gray-600 font-medium">
                      No books listed yet
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      Start selling by adding your first book
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {myBooks.map((book) => (
                      <div
                        key={book.id}
                        className="rounded-2xl border-2 border-gray-200 bg-white hover:shadow-lg transition overflow-hidden"
                      >
                        <div className="aspect-3/4 bg-gray-100 relative">
                          {book.image1Url ? (
                            <img
                              src={book.image1Url}
                              alt={book.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex items-center justify-center h-full text-gray-400 text-4xl">
                              📖
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          {book.pendingApproval && (
                            <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                              ⏳ Pending Admin Review
                            </div>
                          )}
                          <h3 className="font-bold text-gray-900 line-clamp-2 mb-1">
                            {book.title}
                          </h3>
                          <p className="text-sm text-gray-600 mb-2">
                            by {book.author}
                          </p>
                          <div className="flex items-center justify-between mb-3">
                            <span className="text-lg font-bold text-[#11302b]">
                              ${(book.askingPrice / 100).toFixed(2)}
                            </span>
                            <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-600 capitalize">
                              {book.condition}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setEditingBook(book);
                                setShowEditBookModal(true);
                                setShowMyBooksModal(false);
                              }}
                              className="flex-1 px-3 py-2 rounded-xl bg-linear-to-r from-[#11302b] to-[#1a4a40] text-white text-sm font-medium hover:from-[#0d251f] hover:to-[#11302b] transition"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Are you sure you want to delete "${book.title}"?`
                                  )
                                ) {
                                  handleDeleteBook(book.id);
                                }
                              }}
                              className="flex-1 px-3 py-2 rounded-xl bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition"
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Edit Book Modal */}
        {showEditBookModal && editingBook && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
            onClick={() => {
              setShowEditBookModal(false);
              setEditingBook(null);
              setFrontImage(null);
              setBackImage(null);
            }}
          >
            <div
              className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 bg-linear-to-r from-[#11302b] to-[#1a4a40] p-6 flex justify-between items-center rounded-t-3xl">
                <div>
                  <h2 className="text-2xl font-bold text-white">Edit Book</h2>
                  <p className="text-white/70 text-sm mt-1">
                    Update your book listing
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowEditBookModal(false);
                    setEditingBook(null);
                    setFrontImage(null);
                    setBackImage(null);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.target);
                  handleEditBook(editingBook.id, {
                    title: formData.get("title"),
                    author: formData.get("author"),
                    isbn: formData.get("isbn"),
                    department: formData.get("department"),
                    condition: formData.get("condition"),
                    askingPrice: parseInt(formData.get("askingPrice")),
                    estimatedValue:
                      parseInt(formData.get("estimatedValue")) || 0,
                    quantity: parseInt(formData.get("quantity")),
                    description: formData.get("description"),
                  });
                }}
                className="p-6 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Book Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="title"
                      defaultValue={editingBook.title}
                      required
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="Enter book title"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Author <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="author"
                      defaultValue={editingBook.author}
                      required
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="Author name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      ISBN <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="isbn"
                      defaultValue={editingBook.isbn}
                      required
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="ISBN number"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Department <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="department"
                      defaultValue={editingBook.department}
                      required
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                    >
                      <option value="">Select Department</option>
                      <option value="COAB">
                        College of Accountancy & Business
                      </option>
                      <option value="COED">College of Education</option>
                      <option value="COENG">College of Engineering</option>
                      <option value="CONAHS">
                        College of Nursing and Allied Health Sciences
                      </option>
                      <option value="GENED">General Education</option>
                      <option value="LAW">College of Law</option>
                      <option value="MEDICINE">College of Medicine</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Condition <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="condition"
                      defaultValue={editingBook.condition}
                      required
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                    >
                      <option value="like-new">Like New</option>
                      <option value="good">Good</option>
                      <option value="fair">Fair</option>
                      <option value="pre-owned">Pre-Owned</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="quantity"
                      defaultValue={editingBook.quantity}
                      required
                      min="1"
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="Available quantity"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Asking Price (cents){" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      name="askingPrice"
                      defaultValue={editingBook.askingPrice}
                      required
                      min="1"
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="e.g., 2990 for $29.90"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Estimated Market Value (cents)
                    </label>
                    <input
                      type="number"
                      name="estimatedValue"
                      defaultValue={editingBook.estimatedValue || ""}
                      min="0"
                      className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition"
                      placeholder="e.g., 3600 for $36.00"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    defaultValue={editingBook.description}
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#b0c4b2]/50 focus:border-[#56806d] focus:ring-0 transition resize-none"
                    placeholder="Additional details about the book"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Front Cover (optional - leave blank to keep current)
                    </label>
                    <input
                      type="file"
                      id="edit-front-image"
                      accept="image/*"
                      onChange={(e) => setFrontImage(e.target.files[0])}
                      className="hidden"
                    />
                    <label
                      htmlFor="edit-front-image"
                      className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl border-2 border-dashed border-[#b0c4b2] hover:border-[#56806d] cursor-pointer transition bg-[#b0c4b2]/10 hover:bg-[#b0c4b2]/20"
                    >
                      <span className="text-2xl">📷</span>
                      <span className="text-sm text-gray-600">
                        {frontImage
                          ? frontImage.name
                          : editingBook.image1Url
                          ? "Replace front cover"
                          : "Upload front cover"}
                      </span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Back Cover (optional - leave blank to keep current)
                    </label>
                    <input
                      type="file"
                      id="edit-back-image"
                      accept="image/*"
                      onChange={(e) => setBackImage(e.target.files[0])}
                      className="hidden"
                    />
                    <label
                      htmlFor="edit-back-image"
                      className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl border-2 border-dashed border-[#b0c4b2] hover:border-[#56806d] cursor-pointer transition bg-[#b0c4b2]/10 hover:bg-[#b0c4b2]/20"
                    >
                      <span className="text-2xl">📷</span>
                      <span className="text-sm text-gray-600">
                        {backImage
                          ? backImage.name
                          : editingBook.image2Url
                          ? "Replace back cover"
                          : "Upload back cover"}
                      </span>
                    </label>
                  </div>
                </div>

                {(editingBook.image1Url || editingBook.image2Url) && (
                  <div className="grid grid-cols-2 gap-4">
                    {editingBook.image1Url && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          Current Front Cover
                        </p>
                        <img
                          src={editingBook.image1Url}
                          alt="Current front"
                          className="w-full h-32 object-cover rounded-lg border-2 border-gray-200"
                        />
                      </div>
                    )}
                    {editingBook.image2Url && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          Current Back Cover
                        </p>
                        <img
                          src={editingBook.image2Url}
                          alt="Current back"
                          className="w-full h-32 object-cover rounded-lg border-2 border-gray-200"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditBookModal(false);
                      setShowMyBooksModal(true);
                      setEditingBook(null);
                      setFrontImage(null);
                      setBackImage(null);
                    }}
                    className="flex-1 px-6 py-3 rounded-xl border-2 border-[#b0c4b2] text-gray-700 font-medium hover:bg-[#b0c4b2]/20 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingImages}
                    className="flex-1 px-6 py-3 rounded-xl bg-linear-to-r from-[#11302b] to-[#1a4a40] text-white font-medium hover:from-[#0d251f] hover:to-[#11302b] transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {uploadingImages ? "Uploading..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Own Profile Modal */}
        {showProfileMenu && user && (
          <ProfileModal
            userId={user.uid}
            onClose={() => setShowProfileMenu(false)}
            onMessage={(userData) => {
              openChatWithUser(userData);
            }}
            currentUser={user}
            allUsers={allUsers}
            books={books}
            onAddToCart={addToCart}
          />
        )}

        {/* Seller Profile Modal */}
        {showSellerProfileModal && selectedSeller && (
          <ProfileModal
            userId={selectedSeller}
            onClose={() => {
              setShowSellerProfileModal(false);
              setSelectedSeller(null);
            }}
            onMessage={(userData) => {
              openChatWithUser(userData);
            }}
            currentUser={user}
            allUsers={allUsers}
            books={books}
            onAddToCart={addToCart}
          />
        )}

        {/* Seller Orders Modal */}
        <SellerOrdersModal
          isOpen={showSellerOrdersModal}
          sellerOrders={sellerOrders}
          onClose={() => setShowSellerOrdersModal(false)}
          currentUser={user}
        />

        {/* Notifications Modal */}
        <NotificationsModal
          isOpen={showNotificationsModal}
          notifications={notifications}
          onClose={() => setShowNotificationsModal(false)}
          currentUser={user}
        />
      </div>
    </div>
  );
}

export default Dashboard;
