import { useEffect, useRef, useState } from "react";
import { ref, set, update } from "firebase/database";
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";
import { db, storage } from "../../services/firebase";
import { departmentLabel, formatPeso } from "../../utils/bookUtils";
import BookDetailModal from "./BookDetailModal";

function ProfileModal({
  userId,
  onClose,
  onMessage,
  currentUser,
  allUsers,
  books,
  onAddToCart,
}) {
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReasons, setReportReasons] = useState({
    spam: false,
    inappropriate: false,
    scam: false,
    harassment: false,
    fake: false,
  });
  const [customReport, setCustomReport] = useState("");

  const profileUser = allUsers.find((u) => u.uid === userId);
  const userBooks = books.filter((b) => b.sellerId === userId);
  const coverInputRef = useRef(null);
  const avatarInputRef = useRef(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [nameForm, setNameForm] = useState({
    firstName: "",
    lastName: "",
  });
  const [coverFile, setCoverFile] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const trimValue = (value) => (value ?? "").trim();

  useEffect(() => {
    if (!profileUser) return;
    setNameForm({
      firstName: trimValue(profileUser.firstName),
      lastName: trimValue(profileUser.lastName),
    });
    setCoverFile(null);
    setAvatarFile(null);
    setCoverPreview(null);
    setAvatarPreview(null);
    setShowEditProfile(false);
  }, [profileUser]);

  useEffect(() => {
    if (!profileFeedback) return;
    const timer = setTimeout(() => setProfileFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [profileFeedback]);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  if (!profileUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md">
        <div className="bg-white rounded-3xl p-8 text-center">
          <p className="text-gray-600">User not found</p>
          <button
            onClick={onClose}
            className="mt-4 px-6 py-2 bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white rounded-xl"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const isOwnProfile = currentUser?.uid === userId;

  const baseFirstName = trimValue(profileUser.firstName) || "Member";
  const baseLastName = trimValue(profileUser.lastName);
  const headerFirstName = isOwnProfile
    ? trimValue(nameForm.firstName) || baseFirstName
    : baseFirstName;
  const headerLastName = isOwnProfile
    ? trimValue(nameForm.lastName) || baseLastName
    : baseLastName;
  const profileDisplayName = `${headerFirstName}${
    headerLastName ? ` ${headerLastName}` : ""
  }`.trim();
  const coverImageSrc = coverPreview || profileUser.coverPhotoUrl || null;
  const avatarImageSrc = avatarPreview || profileUser.profileImageUrl || null;
  const profileFeedbackTone = {
    success: "text-green-600",
    error: "text-red-600",
    info: "text-gray-600",
  };

  const getInitials = (user) => {
    const first = trimValue(user.firstName);
    const last = trimValue(user.lastName);
    const initials = `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
    return initials || user.email?.[0]?.toUpperCase() || "U";
  };

  const handleNameInputChange = (field, value) => {
    setNameForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCoverSelect = (event) => {
    if (!isOwnProfile) return;
    const file = event.target.files?.[0];
    if (!file) return;
    setShowEditProfile(true); // ensure edit actions and save button appear
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    if (coverInputRef.current) {
      coverInputRef.current.value = "";
    }
  };

  const handleAvatarSelect = (event) => {
    if (!isOwnProfile) return;
    const file = event.target.files?.[0];
    if (!file) return;
    setShowEditProfile(true); // ensure edit actions and save button appear
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }
  };

  const resetProfileChanges = () => {
    setNameForm({
      firstName: baseFirstName,
      lastName: baseLastName,
    });
    setCoverFile(null);
    setAvatarFile(null);
    setCoverPreview(null);
    setAvatarPreview(null);
    setProfileFeedback(null);
    setShowEditProfile(false);
    if (coverInputRef.current) coverInputRef.current.value = "";
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  };

  const uploadProfileAsset = async (file, type) => {
    const timestamp = Date.now();
    const sanitizedName = file.name.replace(/\s+/g, "_");
    const storagePath = `members/${userId}/${type}-${timestamp}-${sanitizedName}`;
    const assetRef = storageRef(storage, storagePath);
    await uploadBytes(assetRef, file);
    return getDownloadURL(assetRef);
  };

  const handleSaveProfile = async () => {
    if (!isOwnProfile) return;

    const trimmedFirst = trimValue(nameForm.firstName);
    const trimmedLast = trimValue(nameForm.lastName);

    if (!trimmedFirst || !trimmedLast) {
      setProfileFeedback({
        type: "error",
        text: "First and last name are required.",
      });
      return;
    }

    const updates = {};
    if (trimmedFirst !== baseFirstName) updates.firstName = trimmedFirst;
    if (trimmedLast !== baseLastName) updates.lastName = trimmedLast;

    if (!coverFile && !avatarFile && Object.keys(updates).length === 0) {
      setProfileFeedback({ type: "info", text: "No new changes to save." });
      return;
    }

    try {
      setSavingProfile(true);
      if (coverFile) {
        updates.coverPhotoUrl = await uploadProfileAsset(coverFile, "cover");
      }
      if (avatarFile) {
        updates.profileImageUrl = await uploadProfileAsset(
          avatarFile,
          "avatar"
        );
      }
      updates.updatedAt = new Date().toISOString();
      await update(ref(db, `members/${userId}`), updates);
      setProfileFeedback({
        type: "success",
        text: "Profile updated successfully!",
      });
      setCoverFile(null);
      setAvatarFile(null);
      setCoverPreview(null);
      setAvatarPreview(null);
      if (coverInputRef.current) coverInputRef.current.value = "";
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      setShowEditProfile(false);
    } catch (error) {
      console.error("Error updating profile:", error);
      setProfileFeedback({
        type: "error",
        text: "Failed to update profile. Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleReportSubmit = async () => {
    const selectedReasons = Object.keys(reportReasons).filter(
      (key) => reportReasons[key]
    );

    if (selectedReasons.length === 0 && !customReport.trim()) {
      alert("Please select at least one reason or provide a custom report");
      return;
    }

    try {
      const reportId = `REPORT-${Date.now()}`;
      const reportData = {
        reportId,
        reportedUserId: userId,
        reportedByUserId: currentUser?.uid,
        reportedByEmail: currentUser?.email,
        reasons: selectedReasons,
        customMessage: customReport,
        timestamp: new Date().toISOString(),
        status: "pending",
      };

      await set(ref(db, `reports/${reportId}`), reportData);

      alert(
        "✅ Report submitted successfully. Thank you for helping keep our community safe."
      );
      setShowReportModal(false);
      setReportReasons({
        spam: false,
        inappropriate: false,
        scam: false,
        harassment: false,
        fake: false,
      });
      setCustomReport("");
    } catch (error) {
      console.error("Error submitting report:", error);
      alert("❌ Failed to submit report. Please try again.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md overflow-y-auto">
      <div className="min-h-screen pb-20">
        <div className="max-w-5xl mx-auto bg-white rounded-3xl shadow-2xl relative">
          {/* Cover Photo Section */}
          <div className="relative h-64 sm:h-80 bg-gradient-to-r from-[#11302b] to-[#1a4a40]">
            {coverImageSrc ? (
              <img
                src={coverImageSrc}
                alt={`${profileDisplayName} cover`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-[#11302b] via-[#1a4a40] to-[#56806d]" />
            )}
            <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/5 via-transparent to-black/20" />

            {/* Close Button */}
            <button
              onClick={onClose}
              className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-md text-white transition hover:bg-black/60 z-10"
            >
              ✕
            </button>

            {/* Edit Cover Button */}
            {isOwnProfile && (
              <>
                <button
                  onClick={() => coverInputRef.current?.click()}
                  className="absolute top-4 right-16 rounded-lg bg-white/90 backdrop-blur-sm px-4 py-2 text-xs sm:text-sm font-semibold text-gray-900 shadow hover:bg-white z-10 transition"
                >
                  Edit Cover
                </button>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleCoverSelect}
                />
              </>
            )}

            {coverPreview && (
              <span className="absolute bottom-3 left-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-gray-800 shadow">
                Preview
              </span>
            )}

            {/* Profile Picture - Overlapping Avatar */}
            <div className="absolute -bottom-24 left-6 sm:left-8 z-20">
              <div className="relative">
                <div className="h-48 w-48 rounded-full border-6 border-white bg-[#56806d] flex items-center justify-center text-white text-6xl font-bold shadow-2xl overflow-hidden">
                  {avatarImageSrc ? (
                    <img
                      src={avatarImageSrc}
                      alt={`${profileDisplayName} avatar`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(profileUser)
                  )}
                </div>
                {isOwnProfile && (
                  <>
                    <button
                      onClick={() => avatarInputRef.current?.click()}
                      className="absolute bottom-3 right-3 rounded-full bg-white p-2.5 text-gray-900 shadow-lg hover:bg-gray-100 transition"
                      title="Change profile photo"
                    >
                      <svg
                        className="w-5 h-5"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" />
                        <path d="M20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                      </svg>
                    </button>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarSelect}
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Profile Info Section */}
          <div className="px-6 sm:px-8 pt-32 pb-6 border-b border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div className="flex-1">
                <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
                  {headerFirstName} {headerLastName}
                </h1>
                <p className="text-gray-600 mt-2 text-sm">
                  {profileUser.email}
                </p>
                {profileUser.createdAt && (
                  <p className="text-xs text-gray-500 mt-2">
                    Member since{" "}
                    {new Date(profileUser.createdAt).toLocaleDateString(
                      "en-US",
                      {
                        year: "numeric",
                        month: "long",
                      }
                    )}
                  </p>
                )}
              </div>
              {isOwnProfile ? (
                <button
                  onClick={() => setShowEditProfile((prev) => !prev)}
                  className="px-6 py-2.5 bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white rounded-lg font-semibold hover:from-[#0d251f] hover:to-[#11302b] transition text-sm sm:text-base"
                >
                  {showEditProfile ? "Close" : "Edit Profile"}
                </button>
              ) : (
                <div className="flex gap-2 sm:gap-3">
                  <button
                    onClick={() => {
                      onMessage(profileUser);
                      onClose();
                    }}
                    className="px-4 sm:px-6 py-2.5 bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white rounded-lg font-semibold hover:from-[#0d251f] hover:to-[#11302b] transition flex items-center gap-2 text-sm sm:text-base"
                  >
                    <svg
                      className="w-4 h-4 sm:w-5 sm:h-5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                    <span className="hidden sm:inline">Message</span>
                  </button>
                  <button
                    onClick={() => setShowReportModal(true)}
                    className="px-4 sm:px-6 py-2.5 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition text-sm sm:text-base"
                  >
                    🚩 <span className="hidden sm:inline">Report</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {isOwnProfile && showEditProfile && (
            <div className="px-6 sm:px-8 py-6 border-b border-gray-200 bg-gray-50">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs sm:text-sm font-semibold text-gray-700">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={nameForm.firstName}
                    onChange={(e) =>
                      handleNameInputChange("firstName", e.target.value)
                    }
                    className="mt-2 w-full rounded-lg border-2 border-[#b0c4b2]/50 px-3 sm:px-4 py-2 sm:py-3 text-gray-800 focus:border-[#56806d] focus:ring-0 text-sm sm:text-base"
                    placeholder="Enter first name"
                  />
                </div>
                <div>
                  <label className="text-xs sm:text-sm font-semibold text-gray-700">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={nameForm.lastName}
                    onChange={(e) =>
                      handleNameInputChange("lastName", e.target.value)
                    }
                    className="mt-2 w-full rounded-lg border-2 border-[#b0c4b2]/50 px-3 sm:px-4 py-2 sm:py-3 text-gray-800 focus:border-[#56806d] focus:ring-0 text-sm sm:text-base"
                    placeholder="Enter last name"
                  />
                </div>
              </div>

              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div className="rounded-xl border-2 border-dashed border-[#b0c4b2] bg-white p-4 text-center">
                  <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-3">
                    Cover Photo
                  </p>
                  {coverImageSrc ? (
                    <img
                      src={coverImageSrc}
                      alt="Cover preview"
                      className="mx-auto h-32 sm:h-40 w-full rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-32 sm:h-40 w-full items-center justify-center rounded-lg bg-[#b0c4b2]/10 text-gray-400 text-xs sm:text-sm">
                      Upload a cover photo
                    </div>
                  )}
                  <button
                    onClick={() => coverInputRef.current?.click()}
                    className="mt-4 inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-[#11302b] to-[#1a4a40] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow hover:from-[#0d251f] hover:to-[#11302b] transition"
                  >
                    Choose Cover
                  </button>
                </div>
                <div className="rounded-xl border-2 border-dashed border-[#b0c4b2] bg-white p-4 text-center">
                  <p className="text-xs sm:text-sm font-semibold text-gray-700 mb-3">
                    Profile Photo
                  </p>
                  <div className="mx-auto h-32 sm:h-40 w-32 sm:w-40 rounded-full border-4 border-[#b0c4b2]/30 bg-[#b0c4b2]/10 flex items-center justify-center overflow-hidden">
                    {avatarImageSrc ? (
                      <img
                        src={avatarImageSrc}
                        alt="Profile preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-3xl sm:text-4xl font-bold text-gray-400">
                        {getInitials(profileUser)}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => avatarInputRef.current?.click()}
                    className="mt-4 inline-flex items-center justify-center rounded-lg border-2 border-[#b0c4b2] px-4 py-2 text-xs sm:text-sm font-semibold text-gray-700 hover:bg-[#b0c4b2]/20 transition"
                  >
                    Choose Photo
                  </button>
                </div>
              </div>

              {profileFeedback && (
                <p
                  className={`mt-4 text-xs sm:text-sm font-medium ${
                    profileFeedbackTone[profileFeedback.type] || "text-gray-600"
                  }`}
                >
                  {profileFeedback.text}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-2 sm:gap-3">
                <button
                  onClick={resetProfileChanges}
                  className="px-4 sm:px-6 py-2 sm:py-3 rounded-lg border-2 border-[#b0c4b2] text-gray-700 font-semibold hover:bg-[#b0c4b2]/20 text-xs sm:text-sm"
                  disabled={savingProfile}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveProfile}
                  className="px-4 sm:px-6 py-2 sm:py-3 rounded-lg bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white font-semibold hover:from-[#0d251f] hover:to-[#11302b] disabled:opacity-60 text-xs sm:text-sm"
                  disabled={savingProfile}
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          {/* Stats Section */}
          <div className="px-8 py-6 bg-[#b0c4b2]/10 border-b border-[#b0c4b2]/30">
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center p-4 bg-white rounded-xl border-2 border-[#b0c4b2]/30">
                <p className="text-3xl font-bold text-[#11302b]">
                  {userBooks.length}
                </p>
                <p className="text-sm text-gray-600 mt-1">Books Listed</p>
              </div>
              <div className="text-center p-4 bg-white rounded-xl border-2 border-gray-200">
                <p className="text-3xl font-bold text-blue-600">
                  {userBooks.reduce(
                    (sum, book) => sum + (book.quantity || 0),
                    0
                  )}
                </p>
                <p className="text-sm text-gray-600 mt-1">Total Books</p>
              </div>
              <div className="text-center p-4 bg-white rounded-xl border-2 border-gray-200">
                <p className="text-3xl font-bold text-green-600">
                  {formatPeso(
                    userBooks.reduce(
                      (sum, book) => sum + (book.askingPrice || 0),
                      0
                    )
                  )}
                </p>
                <p className="text-sm text-gray-600 mt-1">Total Value</p>
              </div>
            </div>
          </div>

          {/* Books Section */}
          <div className="px-8 py-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              {isOwnProfile ? "Your" : `${headerFirstName}'s`} Books
            </h2>
            {userBooks.length === 0 ? (
              <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-300">
                <div className="text-6xl mb-4">📚</div>
                <p className="text-gray-600 font-medium">No books listed yet</p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {userBooks.map((book) => (
                  <button
                    key={book.id}
                    onClick={() => setSelectedBook(book)}
                    className="rounded-2xl border-2 border-[#b0c4b2]/30 bg-white p-4 hover:shadow-xl hover:border-[#56806d] transition text-left cursor-pointer"
                  >
                    <div className="aspect-3/4 bg-[#b0c4b2]/10 rounded-xl mb-3 overflow-hidden">
                      {book.image1Url ? (
                        <img
                          src={book.image1Url}
                          alt={book.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full text-4xl">
                          📖
                        </div>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-900 line-clamp-2 mb-1">
                      {book.title}
                    </h3>
                    <p className="text-sm text-gray-600 mb-2">
                      by {book.author}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-[#11302b]">
                        {formatPeso(book.askingPrice)}
                      </span>
                      <span className="text-xs px-2 py-1 rounded-full bg-[#b0c4b2]/20 text-[#11302b] capitalize">
                        {book.condition}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Book Detail Modal */}
      {selectedBook && (
        <BookDetailModal
          book={selectedBook}
          onClose={() => setSelectedBook(null)}
          onAddToCart={onAddToCart}
          onAddToFavorites={() => {}}
          isFavorite={false}
          openChat={() => {}}
          onViewProfile={onClose}
          currentUser={currentUser}
        />
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white rounded-3xl p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Report User</h2>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ✕
              </button>
            </div>

            <div className="mb-6">
              <p className="text-gray-600 mb-4">Report {profileDisplayName}</p>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3 border-2 border-[#b0c4b2]/40 rounded-xl hover:bg-[#b0c4b2]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportReasons.spam}
                    onChange={(e) =>
                      setReportReasons({
                        ...reportReasons,
                        spam: e.target.checked,
                      })
                    }
                    className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                  />
                  <span className="font-medium text-gray-700">
                    Spam or misleading
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 border-2 border-[#b0c4b2]/40 rounded-xl hover:bg-[#b0c4b2]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportReasons.inappropriate}
                    onChange={(e) =>
                      setReportReasons({
                        ...reportReasons,
                        inappropriate: e.target.checked,
                      })
                    }
                    className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                  />
                  <span className="font-medium text-gray-700">
                    Inappropriate content
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 border-2 border-[#b0c4b2]/40 rounded-xl hover:bg-[#b0c4b2]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportReasons.scam}
                    onChange={(e) =>
                      setReportReasons({
                        ...reportReasons,
                        scam: e.target.checked,
                      })
                    }
                    className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                  />
                  <span className="font-medium text-gray-700">
                    Scam or fraud
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 border-2 border-[#b0c4b2]/40 rounded-xl hover:bg-[#b0c4b2]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportReasons.harassment}
                    onChange={(e) =>
                      setReportReasons({
                        ...reportReasons,
                        harassment: e.target.checked,
                      })
                    }
                    className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                  />
                  <span className="font-medium text-gray-700">
                    Harassment or bullying
                  </span>
                </label>

                <label className="flex items-center gap-3 p-3 border-2 border-[#b0c4b2]/40 rounded-xl hover:bg-[#b0c4b2]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportReasons.fake}
                    onChange={(e) =>
                      setReportReasons({
                        ...reportReasons,
                        fake: e.target.checked,
                      })
                    }
                    className="w-5 h-5 text-[#56806d] rounded focus:ring-[#56806d]"
                  />
                  <span className="font-medium text-gray-700">
                    Fake profile or impersonation
                  </span>
                </label>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Additional details (optional)
              </label>
              <textarea
                value={customReport}
                onChange={(e) => setCustomReport(e.target.value)}
                placeholder="Provide any additional information about your report..."
                className="w-full p-4 border-2 border-[#b0c4b2]/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#56806d] focus:border-transparent resize-none"
                rows="4"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowReportModal(false)}
                className="flex-1 px-6 py-3 border-2 border-[#b0c4b2] text-gray-700 rounded-xl font-semibold hover:bg-[#b0c4b2]/20 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleReportSubmit}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-[#11302b] to-[#1a4a40] text-white rounded-xl font-semibold hover:from-[#0d251f] hover:to-[#11302b] transition"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileModal;
