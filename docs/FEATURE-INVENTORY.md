# Feature Inventory — pre-rebuild snapshot

This document is the safety net for the Mantine UI rebuild: every user-visible behavior,
storage key, and API call of the existing frontend, per component. Rebuild packages
(B1–B4) must reproduce every row unless a row is explicitly struck through with a reason.
The crash-simulation feature (GlobalCrashButton, CrashPage, crashRecovery, /crash route,
crash markers) is intentionally NOT inventoried — it is being removed.

## Recorded rebuild decisions (apply across portals)

- DROPPED: Landing-page crash auto-resume (LandingPage.jsx:11-28 auto-navigated into a portal
  when a crash marker + saved session existed). The crash feature is removed, so this trigger
  disappears. In-portal session restore (per-portal session snapshot keys) IS retained.
- DROPPED: window.confirm() dialogs -> Mantine ConfirmModal everywhere.
- CHANGED: all portals open on Login (with "Create an account" link) instead of Registration.
- CHANGED: avatars and covers fetched as authenticated blobs via AuthImage (quiet 404 -> placeholder,
  no global error interceptor, object-URL cache); backend adds Cache-Control/ETag.
- CHANGED: every window.open/raw fetch on /api/files/** becomes an authenticated apiClient blob call.
- CHANGED: single auth storage key 'library.auth' = {token, userId, username, role} replaces 'token';
  legacy key migrated/cleared on first load.
- CHANGED: all portal session snapshots live in sessionStorage (per-tab, cleared on browser close);
  librarian's moved from localStorage for consistency.

# Student Portal Feature Inventory

## Routing
**LandingPage.jsx** routes to StudentPortal via `navigate('/student')` (button click on Student/Staff card). Route configured in App.jsx: `<Route path="/student" element={<StudentPortal />} />`. On crash recovery, auto-redirects to `/student` if studentPortalCrashMarker exists and studentPortalSession is in localStorage.

---

## StudentPortal.jsx (Main Container)

### BEHAVIORS
- Three screens: "registration", "login", "main"; starts at "registration"
- On mount: checks token and loads session from sessionStorage; if crash marker exists but recovery fails, navigates to "/" with error message
- Session persistence: auto-saves screen, studentInfo, activeTab, selectedBooks, openReaderRecordId whenever state changes
- Recovery message displays for 3.5 seconds after successful session restore
- Welcome header shows studentInfo.fullName with profile circle button (avatar or initials)
- Logout button clears all state, removes token from localStorage, clears session/crash marker, and navigates to registration
- Tab navigation: "Available Books", "Borrowed Books", "Notification Board (with unreadCount)", "Reading History", "My Reviews", "Request a Book"
- Clicking tabs (except "available") clears selectedBooks
- Profile popup overlay (modal) triggered by profile circle button; can close by clicking outside or close button
- Avatar loads via getAvatarUrl(userId); falls back to initials if image fails or not set
- On successful login: sets screen to "main", activeTab to "available", clears openReaderRecordId, loads avatar
- On profile update: updates studentInfo, refreshes avatar URL
- Force logout (if password changed): removes token and logs out
- LoginForm sub-component: username/password form, role validation (STUDENT or STAFF only), error display, back button to registration, back to landing page button, loading state disables inputs
- AvailableBooks selected books flow: click "Borrow" on book or "Select" checkbox → updates selectedBooks → if selectedBooks.length > 0, shows BorrowBook instead of AvailableBooks; selecting books persists them in session

### STORAGE
- `token` (localStorage): JWT token from login, cleared on logout
- `studentPortalSession` (sessionStorage): JSON object { screen, studentInfo, activeTab, selectedBooks, openReaderRecordId, recoveryMessage }
- `studentPortalCrashMarker` (localStorage): "1" if app crashed before reload; cleared after successful recovery

### API
- `authAPI.login({ username, password })`: called in LoginForm.handleSubmit; returns data with success, role, token, userId, fullName, etc.
- `getAvatarUrl(userId)`: constructs avatar image URL; called on mount and on login/profile update
- Crash recovery helpers: `hadCrash()`, `loadPortalSession()`, `savePortalSession()`, `clearCrashMarker()`, `setRestoreError()` from utils/crashRecovery

---

## AvailableBooks.jsx

### BEHAVIORS
- On mount: loads all books via bookService.getAllBooks(); also loads recommendations via borrowService.getRecommendations(userId, 5)
- Escape key closes preview modal when showPreview is true
- Search bar: filters books by title OR author, case-insensitive, real-time as user types
- Genre filter dropdown: filters books by exact genre match (after normalizing multi-genre strings on semicolon/comma)
- Availability filter: "All books", "Available" (quantity > 2), "Limited availability" (0 < quantity <= 2), "Unavailable" (quantity <= 0)
- Published date range filter: "from" and "to" date inputs; filters by ISO date string comparison
- "Clear filters" button: clears all filters; disabled if no filters active
- Selected books: multi-select checkboxes per book; "Select all" checkbox (only selects borrowable books with quantity > 0)
- "Borrow selected" button: disabled if no books selected; passes selectedBooks to onSelectBooks
- Book card displays: title, availability status/color badge, author, genre, publish date, quantity, cover image, summary (clamped or preview), ratings/reviews, action buttons
- Summary preview: if description > 180 chars or contains newline, shows "Quick read summary" link; clicking opens modal with full summary
- "View PDF" button: calls handleViewPDF, opens PDFPreviewModal with book file
- "Borrow" button: disabled if quantity <= 0
- Reviews section on summary modal: displays average rating and review count; "See reviews" link opens reviews popup
- "Write a Review" button on summary modal: opens BookReviewModal
- Recommended section (if recommendations.length > 0): displays recommended books with "Why Recommended" reason; "Borrow" button disabled if matched book unavailable
- Cover image loading: tracks failed cover loads in coverUnavailableIds; on image error, marks unavailable and image not shown
- Book ratings loaded on mount: maps bookId to { averageRating, reviewCount }
- Empty state: "No books match your search or filters." if filters active, else "No books available at the moment."
- Reviews popup modal: displays community reviews sorted by "recent" or "rating"; has "Write a Review" button for logged-in users

### STORAGE
None directly (relays to parent StudentPortal)

### API
- `bookService.getAllBooks()`: called on mount; returns array of book objects with id, title, author, genre, publishedDate, quantity, description, filePath, averageRating, reviewCount
- `borrowService.getRecommendations(userId, 5)`: called on mount or when userId changes; returns array of recommendation objects with bookId, title, author, genre, reason
- `reviewService.getReviewsForBook(bookId, sortBy='recent')`: called by BookReviewsPanel when bookId changes; returns { averageRating, reviewCount, reviews: [...] }

---

## BorrowBook.jsx

### BEHAVIORS
- On mount and when studentInfo changes: calls checkBorrowCount() to fetch active borrow count, default borrow duration, minSelfReturnSeconds
- Deduplicates selectedBooks by id (ignores duplicates)
- Filters selectedBooks into availableBooks (quantity > 0) and unavailableBooks
- MAX_BORROW_LIMIT = 5; calculates remainingLimit = max(0, MAX_BORROW_LIMIT - borrowCount)
- "Proceed to Confirm" button validation:
  - Requires at least one book selected
  - Requires all selected books available (no unavailableBooks)
  - Rejects if borrowCount >= MAX_BORROW_LIMIT with error "You have reached the maximum borrowing limit of 5 books"
  - Rejects if availableBooks.length > remainingLimit with error about reducing selection
  - Button disabled if loading or above conditions fail
- On validation pass: sets showConfirmation = true, shows confirmation screen
- Confirmation screen displays: book count, titles, borrow date (today), due date (calculated from borrowDurationDays), duration in days, info message about returning by due date, info message about minSelfReturnSeconds if > 0
- "Confirm & Borrow" button: calls handleConfirmBorrow which uses Promise.allSettled to borrow each book via borrowService.borrowBook(bookId, userId)
- Success feedback: if all succeeded, shows "✓ Successfully borrowed X book(s)"; if partial, shows success count and error count; refreshes borrow count afterward
- After 2 seconds on success: calls onSuccess() callback and onClose()
- Unavailable books in selection: error displays dynamically
- Empty state: if selectedBooks.length === 0, shows "No books selected"

### STORAGE
None (relays to parent)

### API
- `borrowService.getUserActiveBorrowCount(userId)`: returns { count, borrowDurationDays, minSelfReturnSeconds }
- `borrowService.borrowBook(bookId, userId)`: called for each book; returns confirmation data

---

## BorrowedBooksPanel.jsx

### BEHAVIORS
- On mount: loads borrowed records via borrowService.getUserActiveBorrowings(userId); also calls autoReturnExpiredBooks(userId) first (non-blocking)
- If restoreRecordId provided and loading completes: auto-opens reader for that record
- 5-second interval timer: checks if readerRecord is expired; if so, closes reader, reloads records, shows error "Reading closed automatically because the borrowing period expired."
- Search/filter: case-insensitive search by book title/author/genre (text input)
- Status filter: "ALL" or "BORROWED" (hardcoded, no RETURNED shown)
- "Refresh" button: reloads records with success message "Borrowed records refreshed."
- "Return Selected" button: appears only if selectedIds.size > 0; shows confirmation dialog, calls returnBooksInBulk with array of recordIds, handles mixed success/error responses
- Bulk selection: checkbox per borrowed record (only for isBorrowed status); "Select all" checkbox for visible records
- Book card displays: cover image, title, status badge, author, genre, borrowed date, due date, returned date, days left calculation, overdue/due-soon warnings
- Overdue warning (red): if daysLeft < 0
- Due soon warning (yellow): if daysLeft <= 3 and daysLeft >= 0
- Overdue message: "⚠ This book is overdue! Please return it immediately."
- Due soon message: "⚠ Due in X day(s). Return soon." or "⚠ Due today! Please return soon."
- Expired status: if isExpired(record), disables "Read Book" button, shows "This borrowing has expired and will be auto-returned."
- "Read Book" button: disabled if not BORROWED status or expired; opens reader for that record
- "Return Book" button: disabled if not BORROWED; calls handleReturnBook for single return
- "Write a Review" button: opens BookReviewModal (always available for borrowed books)
- Reader modal (PDFReaderModal lazy-loaded Suspense): displays PDF at readerUrl, shows highlights/bookmarks sidebar
- Reader state persisted to localStorage as JSON with version, bookmarks, highlights, updatedAt
- Bookmarks feature: input label field, "Bookmark Current Page" button; displays list of bookmarks with page #, label, Go to Page button (scrollToPage), Delete button
- Enter key in bookmark label: adds bookmark
- Highlights feature: select text in PDF to highlight; hold Alt+drag for area highlight; confirmation tip allows optional note; displays filtered highlight list with content, page, note, timestamp
- Highlight filter: search highlights by text, note, or page number
- "Jump to Highlight" button: scrolls PDF to highlight position; fallback to page scroll if direct scroll fails
- Last saved timestamp: displays when reader state was persisted
- Reader close: user can click X button or click modal overlay; on close, saves reading progress to readingHistoryService.updateReadingProgress(record.id, progress%)
- Error handling: if book file missing, shows "This book does not have a readable file attached."; if file load fails, shows error in reader
- Record filtering: if query/status filters cause fetched records to no longer match, selectedIds are pruned
- Active count display: "Active: X" in panel header
- Empty state: "No borrowed books found."
- Error display: persistent until new action or 2.5s auto-clear

### STORAGE
- `student-reader-{userId}-{recordId}` (localStorage): JSON object { version: 4, bookmarks: [...], highlights: [...], updatedAt }
  - bookmarks: [{ id, page (int > 0), label (string), createdAt (ISO) }]
  - highlights: [{ id, content: { text }, position: { pageNumber, boundingRect: { pageNumber, x1, y1, x2, y2, width, height }, rects: [...] }, comment: { text, emoji }, createdAt }]
  - Version 3 and below discarded on load; v3+ compatible after normalization

### API
- `borrowService.autoReturnExpiredBooks(userId)`: non-blocking; called on record load
- `borrowService.getUserActiveBorrowings(userId)`: returns array of borrow records with id, status, book (id, title, author, genre, filePath), borrowedDate, returnDate, dueDate
- `borrowService.returnBook(recordId)`: single return; shows success message
- `borrowService.returnBooksInBulk(recordIds)`: bulk return; returns { returnedCount, returned: [{ recordId }], errors: [...] }
- `readingHistoryService.updateReadingProgress(recordId, progressPercent)`: called when reader closes (non-blocking)
- File stream fetch: GET `/api/files/stream?filePath={encodeURIComponent(filePath)}` with Authorization header if token exists; returns blob

---

## StudentManageProfile.jsx

### BEHAVIORS
- On mount: loads profile via authAPI.getStudentProfile(userId); loads avatar via getAvatarUrl(userId)
- Avatar section: circular clickable area; shows loaded image or initials; "Change" overlay text on hover; click opens file input (hidden)
- Avatar upload: accepts JPEG/PNG only, max 2MB; file input onChange calls handleAvatarChange
  - Validates: type check, size check (2MB limit = 2097152 bytes)
  - If valid: uploads via authAPI.uploadAvatar(userId, formData); shows "Profile picture updated!" toast (2.5s); creates blob URL for local preview
  - If invalid: shows error "Please upload a JPG or PNG image" or "Profile picture must be less than 2MB"
  - While uploading: shows "Uploading..." text, input disabled
- Form fields (read-only): username, role
- Form fields (editable): Full Name (required), Current Password (required), New Password (optional, with strength meter if non-empty), Confirm New Password
- Validation:
  - Full Name required and non-empty trim
  - Current password always required for any profile update
  - If new password provided: must match confirmPassword
  - If new password provided: must pass validatePassword (strong password rules: 8+ chars, uppercase, lowercase, digit, special char)
- Confirmation dialog: "Confirm profile update?" before submit
- On save success: clears password fields, calls onProfileUpdated callback with updated studentInfo
  - If passwordChanged in response: removes token and calls onForceLogout (forces re-auth on next login)
- Error/success messages: display and persist until new action or auto-clear
- "Cancel" button: calls onClose
- "Update Profile" button: disabled while saving

### STORAGE
None (server-persisted; password change forces re-login)

### API
- `authAPI.getStudentProfile(userId)`: returns { fullName, username, role }
- `authAPI.uploadAvatar(userId, formData)`: multipart upload; avatar field required
- `authAPI.updateStudentProfile(userId, { fullName, currentPassword, password? })`: returns { passwordChanged }

---

## StudentRegistration.jsx

### BEHAVIORS
- Three form states: registration form, loading, success message
- Form fields: username (min 3 chars), email (validated), fullName, role (STUDENT or STAFF dropdown), password (strong), confirmPassword
- Form validation on submit:
  - Username required, min 3 chars
  - Email required, valid email format (isValidEmail)
  - Full Name required
  - Password must pass validatePassword (strong: 8+ chars, upper, lower, digit, special)
  - Confirm password must match password
  - If any error, show all errors at once, don't submit
- Password strength meter: real-time feedback as user types; shows color-coded strength label
- Error display: per-field inline errors below inputs, and global submit error
- Loading state: disables all inputs and button, button shows "Registering..."
- On submit: POST via authAPI.register({ username, email, password, fullName, role })
- Success: shows "✓ Registration successful! Redirecting to login..." for 1.5 seconds, then calls onRegistrationSuccess() (switches to login screen)
- "Go to Login" button: calls onRegistrationSuccess() to switch to login screen
- "Back to Landing Page" button: navigates to "/"
- Error handling: catches axios errors and displays message; shows submit-level error

### STORAGE
None (form state only)

### API
- `authAPI.register({ username, email, password, fullName, role })`: POST registration; returns { success, message }

---

## StudentNotificationBoard.jsx

### BEHAVIORS
- On mount: loads notifications via borrowService.getStudentNotifications(userId)
- Notifications can be persisted (notificationId exists, lives in DB) or computed (no notificationId, temporary)
- Read state: persisted notifications use isRead field from server; computed use localStorage
- Archive state: computed notifications only (persisted deleted via API)
- Notification key generation: notificationId > id > category+bookId+title+message hash; used for localStorage tracking
- Unread count calculation: persisted notifications with isRead=false OR computed with readMap entry = false
- Category metadata: DUE_REMINDER, BORROWING_UPDATE, BOOK_DELETION, ANNOUNCEMENT, AUTHOR_REPLY, BOOK_REQUEST_UPDATE, GENERAL (with tone and label)
- Priority order: HIGH (0), MEDIUM (1), LOW (2), other (3); sorted by priority then by timestamp descending
- View modes: "ACTIVE" (not archived/deleted) and "ARCHIVED" (archived only)
- Category filter: "ALL" or specific category; counts displayed for each active category
- Search: filters notifications by title/message/category text, case-insensitive
- Filtering logic: applies deleted/archived/view filters, then category, then search term
- Unread pill in header: "Unread: X"
- Category summary pills: counts per category type
- Mark as read: if persisted, calls markNotificationRead(notificationId) then reloads; if fails, falls back to localStorage; if computed, writes to readMap localStorage
- Mark all read: calls markAllNotificationsRead(userId) for persisted, then marks computed items via localStorage
- Delete notification: if persisted, calls deleteNotification(notificationId) then reloads; if fails, archives locally; if computed, archives locally
- Archive: stores in archivedMap localStorage
- Restore: removes from archivedMap; only available in ARCHIVED view
- Notification card displays: category label, priority badge, persisted indicator (●), timestamp, title, message, meta row (tone, book ref ID if exists), action buttons
- Buttons: "Mark as Read" (disabled if already read), "Delete/Archive" (text changes based on persisted), "Restore" (only in ARCHIVED view)
- Error handling: service errors show helpful message or generic "Failed to load notifications"; specific JDBC/EntityManager errors show "Notification service is temporarily unavailable"
- Empty state: "No notifications found."
- Loading state: "Loading notifications..."

### STORAGE
- `student-notification-read-{userId}` (localStorage): map { key: true } for computed notifications marked read
- `student-notification-archived-{userId}` (localStorage): map { key: true } for archived notifications (computed only)
- `student-notification-deleted-{userId}` (localStorage): map { key: true } for deleted notifications (fallback; not actively set but checked in code)

### API
- `borrowService.getStudentNotifications(userId)`: returns array of notification objects with notificationId, category, priority, title, message, timestamp, isRead, referenceBookId
- `borrowService.markNotificationRead(notificationId)`: marks one notification read
- `borrowService.markAllNotificationsRead(userId)`: marks all as read
- `borrowService.deleteNotification(notificationId)`: deletes notification

---

## BookRequestForm.jsx

### BEHAVIORS
- On mount: loads user's past requests via bookRequestService.getUserRequests(userId)
- Form toggle: "+  New Book Request" button shows/hides form; "Cancel Request" button hides form
- Form fields: title (required, max 255), author (required, max 255), genres (multi-select, optional), keywords (optional, max 255), reason (required, 4-row textarea)
- GenreMultiSelect sub-component: dropdown showing PREDEFINED_GENRES; click outside closes dropdown; checkboxes to toggle genres; displays selected genres as tags with remove button
- Validation on submit:
  - Title required and trimmed, max 255 chars
  - Author required and trimmed, max 255 chars
  - Reason required and trimmed
  - Other fields optional
- Duplicate check (client-side only): blocks PENDING requests for same title+author (case-insensitive); shows warning message
- On submit: POST via bookRequestService.submitRequest({ userId, title, author, genre (comma-separated or null), keywords, reason })
- Success: shows "Your book request has been submitted! The librarian will review it shortly." message, resets form, hides form, reloads requests
- Error handling: 409 (conflict) shows as duplicate warning; other errors show as formError
- Status badges: APPROVED (green), REJECTED (red), PENDING (gray)
- Priority badge: URGENT (only shown if priority !== 'NORMAL')
- Request history section: displays all user requests (sorted by creation date descending)
- Status filter tabs: ALL, PENDING, APPROVED, REJECTED; counts shown next to each (except ALL)
- Request cards display: title (quoted), author, genre, keywords, status badge, priority badge, reason, rejection reason (if exists), created/updated dates
- Request list state: empty icon 📋, message varies by filter type
- Loading state: "Loading your requests..."
- Error display: per-request or form-wide

### STORAGE
None (server state only)

### API
- `bookRequestService.getUserRequests(userId)`: returns { requests: [...] } with requestId, title, author, genre, keywords, reason, status, priority, rejectionReason, createdAt, updatedAt
- `bookRequestService.submitRequest({ userId, title, author, genre, keywords, reason })`: returns confirmation data; returns 409 if duplicate detected

---

## BookReviewModal.jsx

### BEHAVIORS
- StarRating sub-component: 5 clickable stars, hover preview, readonly mode supported, aria-label per star
- StarDisplay sub-component: static 5-star display showing rounded average rating; displays average as "X.X (Y)" if count provided
- BookReviewModal component: modal overlay (click outside to close) or Escape key to close
- Form fields: star rating (1-5, required), review text (optional, max 1000), isAnonymous checkbox
- Rating badge: displays text label based on rating (1=Poor, 2=Fair, 3=Good, 4=Very Good, 5=Excellent)
- Character count: "reviewText.length/1000" displayed below textarea
- Anonymous hint: "Your name will appear as 'Anonymous' to other readers."
- Submit button: disabled if rating < 1 or loading; text changes to "Update Review" if existingReview else "Submit Review"
- Validation: requires rating >= 1
- Conflict handling: if 409 error on submit (user already reviewed this book), fetches user's existing reviews, finds the matching review for this book, auto-loads it for editing, shows message "You already reviewed this book. You can edit your existing review now."
- Form header: shows "Edit Your Review" if existingReview, else "Write a Review"
- Book title pill: "📖 '[bookTitle]'"
- On success: shows "Review saved!" message, calls onSaved callback, closes modal after 800ms
- Error display: "Please select a rating (1-5 stars)." if rating < 1

### STORAGE
None (server state only)

### API
- `reviewService.submitReview({ userId, bookId, rating, reviewText, isAnonymous })`: POST new review; returns review object
- `reviewService.updateReview(reviewId, { rating, reviewText, isAnonymous })`: PATCH existing review
- `reviewService.getReviewsByUser(userId)`: GET; returns { reviews: [...] } (used for conflict resolution)

---

## BookReviewsPanel.jsx (Read-only Reviews Display)

### BEHAVIORS
- On mount: loads reviews for book via reviewService.getReviewsForBook(bookId, sort='recent')
- Sort options: "Most Recent" (recent), "Highest Rated" (rating)
- Sort change: fetches reviews with new sort order
- Displays: average rating via StarDisplay, review count, sort dropdown
- Review list: shows reviewer name (or "Anonymous"), star rating, date, review text
- Empty state: "No reviews yet. Be the first to review!"
- Loading state: "Loading reviews..."

### STORAGE
None (in-session only)

### API
- `reviewService.getReviewsForBook(bookId, sortBy='recent')`: returns { averageRating, reviewCount, reviews: [...] } with reviewId, rating, reviewText, reviewerName, createdAt, isAnonymous

---

## MyReviews.jsx

### BEHAVIORS
- On mount: loads user's reviews via reviewService.getReviewsByUser(userId)
- Review cards display: book title, book author, star rating, submission date, review text, "Edit Review" button
- Edit button: opens BookReviewModal in edit mode with existingReview pre-filled
- Modal save: calls handleSaved which reloads reviews (without closing modal; modal self-closes after timeout)
- Empty state: "You haven't reviewed any books yet. Borrow and read a book to leave a review!"
- Loading state: "Loading your reviews..."
- Error display: "Failed to load your reviews."

### STORAGE
None (in-session; reviews stored server-side)

### API
- `reviewService.getReviewsByUser(userId)`: returns { reviews: [...] } with reviewId, bookId, bookTitle, bookAuthor, rating, reviewText, createdAt, isAnonymous

---

## PDFReaderModal.jsx

### BEHAVIORS
- Lazy-loaded via Suspense; fallback: "Loading PDF reader..."
- Renders PDF via react-pdf-highlighter library with pdfjs-dist worker
- PDF loading states: "Loading PDF…" while loading, error message if load fails
- Highlights integration: displays array of saved highlight objects; persist on user action
- Highlight selection: select text in PDF → selection tip appears with optional note input; Enter to confirm, Escape to cancel
- Area highlighting: hold Alt+drag to create area highlight (not text-based)
- Highlight rendering: text highlights show in yellow with popup on hover; area highlights show with semi-transparent overlay
- Monkey-patch: wraps renderHighlightLayer in flushSync to force immediate render (React 18 concurrent rendering fix)
- Select tip component: input field for optional note; "Highlight" button to confirm, "Cancel" button to cancel; Enter key confirms, Escape cancels; autoFocus on input
- Highlight popup: displays comment.text when hovering existing highlight
- Document load callback: calls onDocumentLoad(numPages) when PDF loads; used to track total pages
- Scroll ref callback: calls onScrollRefReady with scrollTo function for programmatic scrolling
- Error message: "✕ Failed to load PDF. The file may be corrupted or unsupported."
- CSS imports: all react-pdf-highlighter styles for Highlight, AreaHighlight, Tip, MouseSelection, pdf_viewer

### STORAGE
None (persisted by BorrowedBooksPanel via localStorage as reader state)

### API
None directly (blob URL passed in; stream already fetched by BorrowedBooksPanel)

---

## ReadingHistory.jsx

### BEHAVIORS
- On mount: loads reading history via readingHistoryService.getReadingHistory(userId, params)
- Three section tabs: "History", "Insights", "Achievements"; default "History"
- Stats row (always visible): Total Borrowed, Books Returned (status=RETURNED), Currently Active (status=BORROWED), Avg. Reading Time (in days)
- History list section: 
  - Filters: search by title/author, author filter, genre dropdown (PREDEFINED_GENRES), status (All/Returned/Active), borrow date from/to range
  - "Apply Filters" button: calls loadHistory() with current filter state
  - "Clear" button: resets all filters and reloads with empty params
  - Export buttons: CSV and PDF (if filteredHistory.length > 0)
  - Table columns: Book Title, Author, Genre, Borrow Date, Return Date, Duration (days), Status, Progress (%), Bookmark (link to last bookmark page or "—")
  - Status badge: "Returned" or "Active" with colored styling
  - Progress bar: visual percentage bar with percentage label
  - Row styling: alternating background based on status (returned vs borrowed)
  - Bookmark integration: reads localStorage for student-reader-{userId}-{recordId} and displays last bookmark page number
  - Sorting: none in list view (displayed as received)
  - Empty states: "No borrowing history yet. Start reading!" or "No records match your filters."
- Insights (charts) section:
  - Genre distribution: pie chart (donut style) with top 8 genres by frequency; legend shows all genres
  - Monthly borrowing trend: bar chart showing last 12 months of borrow activity
  - Empty: "No data yet. Borrow some books to see insights!"
- Achievements section:
  - First Book: borrowed >= 1
  - 5-Book Club: borrowed >= 5
  - 10-Book Club: borrowed >= 10
  - Genre Explorer: read >= 3 different genres
  - Speed Reader: returned book with readingDurationDays <= 3
  - Completionist: reached >= 100% reading progress on a book
  - Cards show icon, label, locked state (🔒 if not earned)
  - Each achievement has tooltip description
- CSV export: comma-separated with escaped quotes; file name "reading_history.csv"
- PDF export: landscape A4, styled table with header banner, alternating rows, footer with page numbers; file name "reading_history.pdf"
- Loading state: "Loading reading history..."
- Error display: "Failed to load reading history."
- Filtering notes: params sent to API only if values non-empty; date range uses ISO format with time (startDate T00:00:00, endDate T23:59:59)

### STORAGE
- Reads from localStorage for bookmarks: `student-reader-{userId}-{recordId}` (shape: { version, bookmarks: [{ page, label, ... }], ... })

### API
- `readingHistoryService.getReadingHistory(userId, params?)`: GET with optional { startDate, endDate, author, genre }; returns { history: [...], totalRecords: N }
  - history items: recordId, bookTitle, author, genre, borrowedDate, returnDate, readingDurationDays, status, readingProgress

---

## Cross-component Patterns

### Session Recovery / Crash Marker
- On StudentPortal mount: checks `studentPortalCrashMarker` in localStorage ("1" = crash occurred)
- If crash marker exists and session restore fails: clears marker, shows error, redirects to "/"
- Successful recovery: clears marker, shows recovery message for 3.5s
- Crash marker set elsewhere in app (likely GlobalCrashButton) to simulate crash for testing

### Authentication
- Token stored in localStorage; required for all API calls
- Login stores token; logout removes token
- Profile update can trigger re-auth if password changed
- Avatar loading uses Bearer token in fetch headers if available

### Date Formatting
- Utility helpers: formatDateTime, getDueDate (from utils/helpers)
- Borrowed dates, return dates, timestamps displayed via helpers

### Notifications
- Real-time unread count synced to StudentPortal header (Notification Board tab)
- onUnreadCountChange callback propagates count changes

### Disable States During Loading
- All submit/action buttons disabled while loading state true
- Form inputs often disabled during loading (especially auth forms)
- Async operations show loading message or spinner

### Validation
- Client-side validation on registration (username, email, password strength)
- Client-side duplicate check on book requests (PENDING status only)
- Server returns detailed error messages displayed to user
- Conflict errors (409) handled specially (e.g., in BookReviewModal)



# Author Portal Feature Inventory

## AuthorPortal.jsx (Main Hub & Book Management)

### BEHAVIORS

**Screen Navigation:**
- Three main screens: registration, login, main portal
- "Welcome, [Full Name]!" header with greeting
- Profile avatar circle button (top right, opens profile popup)
- Publish New Book / Close Publish Form toggle button
- Logout button

**Main Portal Tabs:**
- My Books tab (default) - shows books in three sections
  - Submitted Books (Pending Review) with up to 3 visible, expandable
  - Rejected Books with up to 3 visible, expandable
  - Published / Accepted Books with up to 8 visible, expandable
- Statistics tab
- Reviews tab

**Book List Features (All Sections):**
- Book count badge shown in section header
- Each book shows: cover image thumbnail, title, genre, status badge, date (published or submitted)
- Empty state messages: "No pending submissions.", "No rejected books.", "No accepted books yet."
- Expand/collapse each section with "View list (N more)" button
- Books clickable to open detail modal
- Checkbox selection enabled only for PENDING and APPROVED status
- Bulk toolbar above book sections (always visible when books present)

**Bulk Toolbar:**
- "Select All" checkbox (disabled if no deletable books or loading)
- "Selected: X" counter
- "Delete Selected" button (disabled if no selection)
- Bulk delete confirmation dialog: "Delete X selected books?" with list preview and "Delete Selected Permanently" button
- Success message: "X book(s) deleted successfully." or failure with per-book reasons

**Book Details Modal:**
- Displays: Title, Status badge, Genre, Published Date, Submitted Date, Description
- For rejected books: shows rejection reason
- Cover image preview (fails gracefully if unavailable)
- Action buttons:
  - "Preview Book File" (if filePath exists)
  - "Edit Details" (for PENDING/APPROVED without active borrows)
  - "Delete Book" (for PENDING/APPROVED only)
  - Disabled state with tooltips on edit/delete buttons
- Status-specific hints shown when edit/delete unavailable

**Book Edit Dialog:**
- Title field (0-255 chars max)
- Genre field (0-100 chars max)
- Description textarea (0-1000 chars max)
- AI Summary generation with three styles:
  - Short: 40-80 words teaser
  - Medium: 150-250 words engaging description
  - Detailed: 300-500 words comprehensive synopsis
  - AI buttons show spinner when generating
  - Error displayed if title missing or generation fails
- Character counts not explicitly shown but validation enforced
- Cancel / Save Changes buttons (Save disabled while loading/generating)
- Success message: "Book details updated successfully."

**Book Delete Dialog:**
- Confirmation: "Delete "[Title]"?"
- Warning: "This action is irreversible and cannot be undone."
- Additional warning: "The book record and submission data will be permanently removed."
- Cancel / Delete Permanently buttons
- Success message: "Book deleted successfully."
- Adds deletion notification: "Book "[Title]" was deleted."

**Notifications Board (Right Sidebar):**
- Unread badge showing count (hidden in archived view)
- Active / Archived view tabs
- Filter chips: ALL, APPROVAL, REJECTION, DELETION, ANNOUNCEMENT (with counts)
- Search input with placeholder: "Search [active/archived] notifications"
- Mark All Read button (active view only)
- Empty state: "No notifications available."
- Notification list with items showing:
  - Category label with color coding
  - Priority badge (Urgent for HIGH, Notable for MEDIUM)
  - Timestamp (formatted date/time)
  - Title and message
  - Actions: Mark Read/Unread (active only), Archive/Restore (toggles), Delete
- Sorting by priority then timestamp
- Notification categories:
  - APPROVAL: "Book Approved" - "{Title} has been approved and published"
  - REJECTION: "Book Rejected" - "{Title} has been rejected. Reason: ..." or "Please submit a new version if needed."
  - DELETION: "Book Deletion Update" - "{Count} book(s) deleted from your submissions"
  - ANNOUNCEMENT: "Author Reminder" - "Keep book descriptions clear and complete..."
- Priority order: HIGH (0), MEDIUM (1), LOW (2), Unknown (3)

**Profile Popup:**
- Avatar section with large avatar circle (140px+), initials fallback, overlay "Change" text on hover
- JPG/PNG only, max 2MB, error message for invalid format/size
- "Profile picture updated!" success message
- Username field (disabled, read-only)
- Role field (disabled, read-only)
- Full Name field (0-255 chars max, required)
- Current Password field (required for any profile update)
- New Password field (optional, optional, password strength indicator with % and color, feedback label)
- Confirm New Password field
- Bio textarea (0-2000 chars max, shows "0/2000" counter)
- Form validation errors inline below fields
- Profile validation message: "Profile updated successfully."
- Password change triggers logout with message: "Profile updated successfully. Logging out..." (1.8s delay)
- Logout pending shows "Logging out..." on submit button
- Dialog disabled while loading or logout pending
- Close button (disabled when loading/logout pending)
- Cancel / Update Profile buttons

**Session Recovery:**
- On portal mount, attempts to restore from SESSION_STORAGE
- Restores: screen, authorInfo, mainTab, showPublishForm, notificationView, notificationFilter, notificationSearch, selectedBookIds, showBulkDeleteDialog, showProfilePopup, selectedBook
- Recovery success message: "Recovered your previous author session successfully." (3.5s timeout)
- Recovery failure redirects to landing page with error: "Session recovery failed. Returning to home screen."

**Status Behaviors:**
- PENDING books: editable, deletable, in Submitted section
- APPROVED books: editable if activeBorrows === 0, otherwise tooltip "This book cannot be edited because it is currently borrowed by a user.", deletable, in Accepted section
- REJECTED books: read-only, non-deletable, in Rejected section, shows rejectionReason field

**Book Cover Display:**
- URL pattern: `/api/files/cover/{bookId}`
- Graceful fallback if image fails to load
- Cover unavailability tracked in coverUnavailableIds state

**Date Formatting:**
- Books and notifications show localized date format
- Invalid/missing dates show "Date unavailable" or "Time unavailable"

---

## BookPublishing.jsx (Multi-Step Form)

### BEHAVIORS

**Form Steps:**
- Step 1: Book details form (title, genres, description, file upload, optional cover image)
- Step 2: Preview modal before submission
- Step 3: Success confirmation screen

**Book Title Field:**
- Text input, required
- Character limit enforced (no max shown, validated on submit)
- Error: "Title is required"

**Author Name Field:**
- Auto-populated from authorInfo.fullName
- Disabled, read-only

**Genres Section:**
- Predefined genres checkboxes (15+ options + "Others")
- Multi-select allowed
- "Select all that apply" hint
- If "Others" selected, additional required text field appears below
- "Please specify" label for custom genre field
- Error if no genre selected: "Please select at least one genre"
- Error if "Others" selected without text: "Please specify your genre in Others"
- Selected genres displayed as: "Selected: [Genre1], [Genre2], ..."

**Description / Abstract Field:**
- Textarea (6 rows)
- Minimum 50 characters required
- Maximum 5000 characters enforced
- Character counter: "X / 5000 characters" (red if > 5000)
- AI Generate buttons (Short/Medium/Detailed):
  - Short: 40-80 words teaser
  - Medium: 150-250 words engaging catalog description
  - Detailed: 300-500 words comprehensive synopsis
  - Spinner animation while generating
  - Error shown if generation fails
  - Disabled if AI already generating or form loading
- "Accept Summary" button appears when description >= 50 chars
- Click Accept Summary shows: "Summary accepted! You can still edit it before submitting." (3s timeout)
- Validation error: "Description is required" or "Description must be at least 50 characters" or "Description must not exceed 5000 characters"

**Book File Upload:**
- Required field
- Accepted formats: PDF, TXT, DOCX, DOC
- Max 10MB
- Drag & drop area with "Click to upload or drag and drop" label
- Once selected: shows file card with icon, filename, file size, "Choose another file" link
- Remove button (x) to clear selection
- Error messages:
  - "Please upload a PDF, TXT, or DOCX file"
  - "File size must be less than 10MB"
  - "Please upload a book file" (on submit)

**Cover Image Upload (Optional):**
- Accepted formats: JPG, PNG
- Max 5MB
- Drag & drop area with "Click to upload an optional cover image" label
- Once selected: shows file card with icon, filename, file size
- Remove button (x) to clear selection
- Preview in preview modal shows: "🖼 [filename] ([size] MB)"
- Error messages:
  - "Please upload a JPG or PNG image file"
  - "Cover image size must be less than 5MB"

**Draft Auto-Save:**
- Saves every 400ms while step < 3
- Saves: title, genres, otherGenreText, description (NOT file/coverImage)
- localStorage key: `author-book-draft-{authorId}`
- Shows "Auto-save active (last saved 2:34:15 PM)" in draft status bar
- Or just "Auto-save active" if never saved
- "Discard Draft" button clears and resets form
- Clears draft notice on discard
- On page load, restores saved values and shows: "Draft restored. Re-upload files before submitting."
- Clears draft on successful submission

**Form Actions:**
- Cancel button (if onCancel provided)
- Preview & Submit button (opens preview modal)

**Preview Modal:**
- Shows all form data read-only
- Title displayed prominently
- Cover image preview if provided
- Author name
- Genres shown as tags
- Description paragraph
- File info: clickable to open PDF preview
- Edit button (closes preview, returns to form)
- Confirm & Submit button (submits and shows "Uploading and saving book...")
- Submit errors displayed in modal
- Modal closable via X button or click outside (if not loading)

**Success Confirmation Screen (Step 3):**
- "Book Submitted Successfully!" heading
- Book title displayed: ""{Title}""
- Message: "has been submitted for librarian approval"
- Timeline showing:
  1. Submitted (✓) - "Your book is now in the review queue"
  2. Under Review (⏳) - "A librarian will review your submission"
  3. Published (📚) - "Your book will be available to students"
- Tip: "You can track the status in your dashboard while it is being reviewed."
- "Back to Dashboard" button clears form, resets step to 1, calls onSubmitSuccess, closes overlay

**Validation:**
- Runs on Preview & Submit click
- Prevents submit if validation fails
- Friendly error for "author not found": "Your author session is no longer valid. Please log out, sign in again, and retry."

---

## AuthorRegistration.jsx (Sign-Up Flow)

### BEHAVIORS

**Registration Form Fields:**
- Username (required, min 3 chars)
  - Error: "Username is required"
  - Error: "Username must be at least 3 characters"
- Email (required, valid email format)
  - Error: "Email is required"
  - Error: "Please enter a valid email"
- Full Name (required)
  - Error: "Full Name is required"
- Password (required, strong password)
  - Placeholder: "Min 8 chars, uppercase, lowercase, digit, special char"
  - Real-time strength feedback with colored progress bar
  - Strength labels: Weak, Fair, Good, Strong, Excellent
  - Error: password validation error from validator (e.g., "Password must contain at least one special character")
- Confirm Password (required, must match)
  - Error: "Passwords do not match"
- Bio (optional, max 1000 chars)
  - Placeholder: "Tell us about yourself as an author..."
  - Character counter: "X/1000 characters"
  - Error: "Bio must not exceed 1000 characters"

**Form Submission:**
- Validates all fields before sending
- Shows "Registering..." on submit button during loading
- Success message: "✓ Registration successful! Redirecting to login..." (1.5s delay, then calls onRegistrationSuccess)
- Clears form on success
- Error messages from server shown as submit error

**Navigation:**
- "Already have an account? Go to Login" link
- "← Back to Landing Page" link
- Both disabled while loading

---

## AuthorStats.jsx (Analytics & Dashboard)

### BEHAVIORS

**Top Bar:**
- Title: "Your Publishing Statistics"
- Controls (no-print):
  - Customize button (toggles settings panel, shows active state)
  - Export CSV button (downloads stats-{authorId}-{date}.csv)
  - Print / PDF button (opens browser print dialog)

**Settings Panel:**
- "Toggle dashboard sections:" heading
- Checkboxes for 8 widgets:
  1. Summary Cards
  2. Portfolio Breakdown (pie chart)
  3. Rating Distribution (bar chart)
  4. Borrows per Book (bar chart)
  5. Reads per Book (bar chart)
  6. Avg Rating per Book (bar chart)
  7. Borrow Trends (line chart with weekly/monthly toggle)
  8. Published Books Table

**Summary Cards (8 total):**
- Total Books (value + count)
- Published (value)
- Pending Review (value)
- Rejected (value)
- Total Borrows (value)
- Completed Reads (value + "read to 100%" sub-label)
- Total Reviews (value)
- Avg Rating (value formatted as "X.X / 5" or "N/A" + review count sub-label)

**Charts & Visualizations:**

*Portfolio Breakdown (Donut Pie Chart):*
- Shows distribution of: Published, Pending, Rejected books
- Only visible statuses shown
- Percentage labels on pie slices
- Color coding: Published=#27ae60, Pending=#f39c12, Rejected=#e74c3c
- Empty state: "No books submitted yet."

*Rating Distribution (Bar Chart):*
- X-axis: 1★, 2★, 3★, 4★, 5★
- Y-axis: Review count
- Bars colored by star (red→yellow→green gradient)
- Empty state: "No reviews yet."

*Total Borrows per Published Book (Bar Chart):*
- Horizontal bar chart showing top books by borrow count
- Book titles truncated to 18 chars with "…"
- Empty state: "No published books yet." or "No borrows recorded yet."

*Completed Reads per Published Book (Bar Chart):*
- Horizontal bar chart showing top books by completed reads
- Book titles truncated to 18 chars
- Empty state: "No published books yet." or "No completed reads recorded yet."

*Average Rating per Published Book (Bar Chart):*
- Horizontal bar chart showing top 10 published books by avg rating
- Y-axis domain 0-5 with ticks at 1,2,3,4,5
- Book titles truncated to 18 chars
- Only shown if books with ratings exist

*Borrow Trends (Line Chart):*
- X-axis: Time periods (dates)
- Y-axis: Borrow count
- Line chart with dots and active dot on hover
- Weekly/Monthly toggle buttons above chart
- Empty state: "No borrow history to show."
- Loading state: "Loading trend data…"
- Error state shown in red if trend fetch fails

*Published Books Detail Table:*
- Columns: Title, Genre, Total Borrows, Active Borrows, Unique Readers, Completed Reads, Avg Rating, Reviews, Published
- Sorted by total borrows descending
- Only shown if published books exist
- Rating shown as "X.X ★" or "—"
- Clickable rows (not explicitly stated, but table present)

**CSV Export Columns:**
- Header rows with timestamp and empty separators
- SUMMARY section: Metric, Value pairs
- PUBLISHED BOOKS section with headers: Title, Genre, Total Borrows, Active Borrows, Unique Readers, Completed Reads, Avg Rating, Reviews, Published Date
- BORROW TRENDS section (if trends available): Period, Borrows
- Filename format: `author-stats-{authorId}-{YYYY-MM-DD}.csv`

**Widget Customization:**
- Settings saved to localStorage per author
- Defaults all widgets to visible

---

## AuthorReviews.jsx (Review Management & Analytics)

### BEHAVIORS

**Summary Bar:**
- Count of books with reviews (X book/books)
- Total reviews count (X review/reviews)
- Flagged reviews count (if any) with "⚑" icon

**Feedback Analytics Panel (Collapsible):**
- Toggle button shows/hides details
- Chevron indicator (▾ when open)
- Always collapsed/open toggle preserves state

*Analytics Pills:*
- Total reviews count
- Avg rating (e.g., "4.2★ avg")
- Reply rate (e.g., "5 replied (45%)")
- Book count (X book/books)
- Sentiment loading status (if analyzing)

*Sentiment Analysis Bar Chart:*
- Positive (green #16a34a)
- Neutral (orange #d97706)
- Negative (red #dc2626)
- Each shows: Label, fill bar, count, percentage

*Rating Distribution Bar Chart:*
- 5★, 4★, 3★, 2★, 1★ (in that order)
- Each shows: Label, fill bar, count, percentage

*Reply Rate by Book:*
- Per-book bar showing replied count vs total reviews
- Book titles truncated to 22 chars with "…"
- Each shows: Label, fill bar, count, percentage

**Book Selector Sidebar:**
- Navigation list of all books with reviews
- Each book entry shows:
  - Book title
  - Meta: review count + avg rating (e.g., "4 reviews · 4.2★")
  - Flag count if any (e.g., "⚑3")
  - Sentiment dots (positive count with "+", negative count with "−")
- Selected book highlighted with "active" state

**Review Pane:**
- Header shows book title and rating info:
  - Star display (filled/empty stars)
  - Avg rating formatted as "X.X / 5"
  - Review count (X review/reviews)

**Review Cards:**

*Review Display:*
- Reviewer avatar circle (first letter uppercase)
- Reviewer name or "Anonymous"
- Review date (formatted: "Jan 15, 2026")
- Star rating display (filled stars 1-5)
- Sentiment badge (Positive/Neutral/Negative) with color
- Flag badge (if flagged): "⚑ Flagged" with tooltip of reason
- Review text paragraph (if exists)
- Card has different styling if flagged (subtle background)

*Reply Section (if author replied):*
- "Your reply" label
- Reply text paragraph
- Reply date
- Edit button
- Delete button (shows "Deleting…" when loading)

*Reply Form (when creating/editing):*
- Label: "Write a reply" or "Edit your reply"
- Template row with 5 preset chips:
  1. "Thank reader" - "Thank you so much for taking the time to read and review my book! Your support means a lot to me."
  2. "Appreciate praise" - "I'm thrilled you enjoyed the book! Your kind words are truly encouraging and motivate me to keep writing."
  3. "Acknowledge feedback" - "Thank you for your honest feedback. I take all reader opinions seriously and will keep your thoughts in mind for future work."
  4. "Respond to criticism" - "I'm sorry the book didn't fully meet your expectations. I appreciate you sharing your thoughts — it helps me grow as an author."
  5. "Invite further reading" - "Thank you for your review! If you enjoyed this one, I hope you'll check out my other works in the library."
- Textarea (3 rows, max 1000 chars)
- Char counter: "X / 1000" (highlights "near-limit" if > 950)
- Error messages shown below counter
- Cancel / Post Reply buttons (or "Update Reply" if editing)
- Buttons disabled while loading

*Flag Review Modal:*
- Title: "Flag Inappropriate Review"
- Description: "This review will be marked for librarian moderation. Optionally describe the issue."
- Textarea for reason (max 500 chars)
- Cancel / Flag Review buttons
- Modal overlay with backdrop

*Review Footer Actions:*
- Reply button (if no reply yet) - opens reply form
- Archive/Remove Flag / Flag button (if review text exists)
  - Removes flag: "Remove Flag" (if already flagged)
  - Adds flag: "⚑ Flag" (if not flagged)
- Button shows "…" while flagging/unflagging

**Sentiment Analysis:**
- Rating-based sentiment assigned immediately on load:
  - 4-5 stars: POSITIVE
  - 3 stars: NEUTRAL
  - 1-2 stars: NEGATIVE
- Gemini API refinement for reviews with text (async, optional fallback to rating)
- sentimentMap tracks by reviewId

**Empty States:**
- No published books: "You have no published books with reviews yet."
- Sub: "Reviews from readers will appear here once your books are approved and borrowed."
- No reviews for book: "No reviews yet for this book."

**Error Handling:**
- Load error: "Failed to load reviews. Please try again."
- Reply error: "Failed to post reply" (or server message)
- Delete reply error: "Failed to delete reply"
- Flag error: "Failed to flag review"
- Unflag error: "Failed to unflag review"

**Reply State Management:**
- Replies can be created (POST), edited (PUT), deleted
- Reply text trimmed before submit
- Reply character limit enforced (1000 max)
- Replying toggles form visibility
- Updated review data merged into state on successful reply/delete

---

## STORAGE

### AuthorPortal.jsx

**sessionStorage:**
- `authorPortalSession`: JSON object
  ```json
  {
    "screen": "registration|login|main",
    "authorInfo": { userId/id, username, role, fullName, bio },
    "mainTab": "books|stats|reviews",
    "showPublishForm": boolean,
    "notificationView": "ACTIVE|ARCHIVED",
    "notificationFilter": "ALL|APPROVAL|REJECTION|DELETION|ANNOUNCEMENT",
    "notificationSearch": string,
    "selectedBookId": number|null,
    "selectedBookIds": [number],
    "showBulkDeleteDialog": boolean,
    "showProfilePopup": boolean
  }
  ```

**localStorage:**
- `token`: JWT token string
- `author-notification-state-{authorId}`: JSON object
  ```json
  {
    "archivedNotificationIds": [string],
    "readNotificationIds": [string],
    "deletedNotificationIds": [string],
    "manualNotifications": [{
      "id": string,
      "category": "APPROVAL|REJECTION|DELETION|ANNOUNCEMENT",
      "priority": "HIGH|MEDIUM|LOW",
      "title": string,
      "message": string,
      "timestamp": ISO string
    }]
  }
  ```

### BookPublishing.jsx

**localStorage:**
- `author-book-draft-{authorId}`: JSON object
  ```json
  {
    "title": string,
    "genres": [string],
    "otherGenreText": string,
    "description": string,
    "savedAt": ISO timestamp
  }
  ```

### AuthorStats.jsx

**localStorage:**
- `author-stats-widgets-{authorId}`: JSON object
  ```json
  {
    "cards": boolean,
    "portfolio": boolean,
    "ratingDist": boolean,
    "borrows": boolean,
    "reads": boolean,
    "ratingPerBook": boolean,
    "trends": boolean,
    "table": boolean
  }
  ```

### AuthorRegistration.jsx
- No persistent storage (only form state)

### AuthorReviews.jsx
- No persistent storage (only component state)

---

## API

### AuthorPortal.jsx

**authAPI:**
- `loginAuthor({ username, password })` - POST /api/auth/login/author
  - Returns: { success, token, ...userInfo }
  - Called on login form submission
  
- `uploadAvatar(authorId, formData)` - POST /api/auth/avatar
  - Called on avatar file selection with file in FormData
  
- `updateAuthorProfile(authorId, payload)` - PUT /api/auth/profile/{authorId}
  - Payload: { fullName, currentPassword, password?, bio? }
  - Returns: { message, fullName, bio, passwordChanged }
  - Called on profile update form submission

**bookService:**
- `getAuthorBooks(authorId)` - GET /api/books/author/{authorId}
  - Returns: { data: [books] }
  - Called on mount and after book operations
  
- `updateAuthorBook(authorId, bookId, data)` - PUT /api/books/{bookId}
  - Payload: { authorId, title, genre, description }
  - Called on edit form submission
  
- `deleteAuthorBook(authorId, bookId)` - DELETE /api/books/{bookId}
  - Called on single book delete confirmation
  
- `bulkDeleteAuthorBooks(authorId, bookIds)` - POST /api/books/bulk-delete
  - Returns: { deletedCount, failedCount, failedBooks: [{bookId, reason}] }
  - Called on bulk delete confirmation
  
- `generateBookSummary({ title, genres, style })` - POST /api/books/generate-summary
  - Params: style = 'short' | 'medium' | 'detailed'
  - Returns: { summary: string }
  - Called when AI generate buttons clicked

### BookPublishing.jsx

**bookService:**
- `generateBookSummary({ title, genres, style })` - POST /api/books/generate-summary
  - Same as AuthorPortal

- `submitBook(formData)` - POST /api/books/submit
  - FormData fields: authorId, title, description, genres[] (multi), file, coverImage (optional)
  - Called on final submission

### AuthorRegistration.jsx

**authAPI:**
- `register(payload)` - POST /api/auth/register
  - Payload: { username, email, password, fullName, bio?, role: 'AUTHOR' }
  - Returns: { success, message }
  - Called on registration form submission

### AuthorStats.jsx

**bookService:**
- `getAuthorStats(authorId)` - GET /api/author-stats/{authorId}
  - Returns: {
      summary: {
        totalBooks, publishedBooks, pendingBooks, rejectedBooks,
        totalBorrows, totalCompletedReads, totalReviews, overallAverageRating
      },
      books: [{
        id/bookId, title, genre, status, totalBorrows, activeBorrows,
        uniqueReaders, completedReads, averageRating, reviewCount, publishedDate
      }],
      ratingDistribution: { 1-5: count }
    }
  - Called on component mount

- `getAuthorStatsTrends(authorId, period)` - GET /api/author-stats/{authorId}/trends
  - Query param: period = 'monthly' | 'weekly'
  - Returns: [{ period: string, count: number }]
  - Called when trendPeriod changes or stats load

### AuthorReviews.jsx

**reviewService:**
- `getReviewsForAuthor(authorId)` - GET /api/reviews/author/{authorId}
  - Returns: [{
      bookId, bookTitle, reviewCount, averageRating,
      reviews: [{
        reviewId, rating, reviewText, reviewerName, createdAt,
        authorReply, authorReplyAt, flagged, flagReason
      }]
    }]
  - Called on component mount

- `analyzeSentiment(reviews[])` - POST /api/sentiment/analyze
  - Payload: [{ id: reviewId, rating, text: reviewText }]
  - Returns: { sentiments: { reviewId: 'POSITIVE'|'NEUTRAL'|'NEGATIVE' } }
  - Called async after review load (Gemini API refinement)

- `replyToReview(reviewId, authorId, text)` - POST /api/reviews/{reviewId}/reply
  - Payload: { authorId, reply: text }
  - Returns: { ...updatedReview }
  - Called on reply form submission

- `deleteReply(reviewId, authorId)` - DELETE /api/reviews/{reviewId}/reply
  - Query param: authorId
  - Returns: { ...updatedReview }
  - Called on delete reply button

- `flagReview(reviewId, authorId, reason)` - POST /api/reviews/{reviewId}/flag
  - Payload: { authorId, reason }
  - Returns: { ...updatedReview }
  - Called on flag modal confirmation

- `unflagReview(reviewId, authorId)` - DELETE /api/reviews/{reviewId}/flag
  - Query param: authorId
  - Returns: { ...updatedReview }
  - Called on remove flag button

---

## VALIDATION RULES

### AuthorPortal Edit Book Form:
- Title: required, max 255 chars
- Genre: required, max 100 chars
- Description: required, max 1000 chars

### AuthorPortal Profile Form:
- Full Name: required, max 255 chars
- Bio: max 2000 chars
- Current Password: required (for any update)
- New Password: optional, must match confirm password, strong password required if provided
- Password strength: 0-4 scale (Weak → Excellent)

### BookPublishing Form:
- Title: required
- Genres: at least one required; if "Others" selected, custom text required
- Description: required, minimum 50 chars, maximum 5000 chars
- File: required, PDF/TXT/DOCX only, max 10MB
- Cover Image: optional, JPG/PNG only, max 5MB

### AuthorRegistration Form:
- Username: required, min 3 chars
- Email: required, valid email format
- Full Name: required
- Password: required, strong password (8+ chars, uppercase, lowercase, digit, special)
- Confirm Password: required, must match password
- Bio: optional, max 1000 chars

### AuthorReviews Reply Form:
- Reply text: max 1000 chars, required if submitting
- Flag reason: optional, max 500 chars



# Librarian Portal Feature Inventory

## LibrarianPortal.jsx

### BEHAVIORS
- Screen state management: cycles through 'registration', 'login', 'main' screens
- Tab-based navigation within main screen: approval, managebooks, users, profile, records, notifications, bookrequests, downloadstats
- JWT token decoding from localStorage to extract userId, username, fullName, role (validates LIBRARIAN role)
- Session recovery on mount: attempts to restore from saved session, then token, then navigates to home if failed
- Recovery message displays for 3.5 seconds after successful session restoration
- Logout button clears all state, removes token, and returns to registration or login screen
- Tab button shows unread notification count in "Notification Board" label (dynamic)
- Conditional tab rendering: displays corresponding component based activeTab value
- Login form has two input fields (username, password) with focus states, loading state during submission
- Login form displays error message if login fails, clears on input change
- Registration and login buttons disabled during loading
- "Back to registration" and "Back to landing page" buttons in login form

### STORAGE
- localStorage key 'token': JWT token string
- localStorage key 'librarianPortalSession' (via SESSION_STORAGE_KEY): { screen: 'registration'|'login'|'main', librarianInfo: { userId, username, fullName, role }, activeTab: string }
- localStorage key 'librarianPortalCrashMarker' (via crash recovery utils): crash marker flag [REMOVED with crash feature]

### API
- authAPI.loginLibrarian({ username, password }): called on login form submit, returns { success, token, userId, username, fullName, role }

## LibrarianRegistration.jsx

### BEHAVIORS
- Registration form with 6 fields: username, email, fullName, password, confirmPassword, employeeId (optional)
- Real-time password strength meter: displays color-coded strength bar and label (updates as user types)
- Password strength levels: weak/fair/good/strong with color feedback
- Validation on submit: username required, email format validation, password strength validation (min 8 chars, uppercase, lowercase, digit, special char), passwords must match, fullName required
- Error message displayed per field below input, cleared when user starts typing
- Success message displays "✓ Registration successful! Redirecting to login..." then redirects after 1.5s delay
- Submit button disabled during loading
- Form clears on successful submission
- "Go to Login" and "Back to Landing Page" link buttons at bottom

### STORAGE
- None (form state is local only)

### API
- authAPI.register({ username, email, password, fullName, employeeId, role: 'LIBRARIAN' }): called on form submit, returns { success, message }

## LibrarianApproval.jsx

### BEHAVIORS
- Split-pane layout: pending books on left, approved books library on right
- Pending books display with columns: Select, Book (title + status badge + author), Genre, Submitted date, Actions
- Expandable book rows: "View details" button toggles description display
- Search/filter by title, author username, genre
- Status filter dropdown: All Status, Pending
- Submitted date filter via date input
- Bulk selection: checkbox per book, "Select all" checkbox in toolbar
- Bulk approval/rejection buttons enabled only when books selected
- Individual book actions: Preview PDF, Download, Approve, Reject, View details
- Approval/rejection confirmation dialog with optional rejection reason textarea (max 500 chars)
- Confirmation count shows number of books being acted on
- Rejection reason field only shows in rejection dialog
- After action, success message shows count of approved/rejected: "1 submission approved successfully"
- Failed submissions show: "N updated, M failed" with error message
- All selected books and expanded state cleared after successful action
- Approved books shown as cards with title, author, genre, Preview PDF and Download buttons, Details button
- Details modal for approved books shows title, author, genre, published date, description, Preview PDF button
- Preview PDF opens PDFPreviewModal
- Download button opens PDF in new tab via `/api/files/download?filePath=...` [REBUILD NOTE: convert to authenticated apiClient blob download]
- Empty state for both sections: "No books pending approval" or "No approved books available"
- Stat chips show: Pending count, Selected count, Approved count

### STORAGE
- None

### API
- bookService.getPendingBooks(): called on mount, returns pending books array
- bookService.getAllBooks(): called on mount, returns all books array, filtered for APPROVED status
- bookService.approveBook({ bookId, approved: boolean, rejectionReason: string|null }): called on bulk/individual approval or rejection, returns updated book

## ManageAllUsers.jsx

### BEHAVIORS
- Users table with columns: Select, Username, Full Name, Email, Role, Employee ID, Status (Active/Deactivated), Activity (last login, borrowed count, overdue count, last borrowed date), Actions
- Search by username, full name, email, employee ID
- Role filter: All Roles, Student, Staff, Author, Librarian
- Status filter: All Status, Active, Deactivated
- Users sorted alphabetically by username (useMemo)
- Select all checkbox enables/disables all visible user selections
- Bulk edit modal with status and role dropdowns (optional fields)
- Bulk actions: Apply Bulk Update, Activate Selected, Deactivate Selected (all require confirmation)
- Add New User form with fields: username, fullName, email, role, password (temp), optional employeeId (for Staff/Librarian), optional bio (for Author, max 2000 chars)
- Employee ID and bio fields conditionally shown based on selected role
- Edit user panel shows after clicking Edit: can modify fullName, email, role, employeeId (conditional)
- Edit/create/bulk operations require window.confirm() before proceeding [REBUILD NOTE: use Mantine ConfirmModal]
- All user modifications show success message "User updated successfully" or appropriate message
- Role change during edit/create updates conditional field visibility
- Activity stats loaded separately and displayed in table (borrowedCount, overdueBorrowings, lastBorrowedAt, returnedCount)
- Individual user deactivate/activate buttons
- User creation requires all fields except employeeId and bio (role-dependent)
- User edit requires fullName and email

### STORAGE
- None (activity map state is computed from API)

### API
- borrowService.getAllBorrowingRecords(): called on mount to load activity data, returns borrowing records array
- librarianService.getAllUsers(params): params = { search?, role?, active? }, called on mount and after any user change, returns users array
- librarianService.updateUser(userId, { fullName, email, employeeId, role }): called on edit save
- librarianService.bulkUpdateUsers({ userIds: [], role?, active? }): called on bulk edit
- librarianService.bulkDeactivateUsers(userIds: []): called on bulk deactivate action
- librarianService.bulkActivateUsers(userIds: []): called on bulk activate action
- librarianService.deactivateUser(userId): called on individual deactivate
- librarianService.activateUser(userId): called on individual activate
- librarianService.createUser({ username, fullName, email, role, password, employeeId?, bio? }): called on create user submit

## ManagePublishedBooks.jsx

### BEHAVIORS
- Book management table with columns: Select, Title, Author, Genre, Status, Source, Quantity, Actions
- Search by title, author, genre via query filter
- Status filter: All Status, Approved, Pending, Rejected
- Source filter: All Sources, Author Submissions, Librarian Added, Downloaded
- Genre and author text filters (separate inputs)
- Bulk selection with "Select all" checkbox
- Bulk delete and bulk edit buttons
- Add Book button opens wide modal form
- Edit button opens modal with existing book data parsed
- Genre parsing: splits comma-separated genres, separates known genres from custom (Others category)
- Genre selection via toggle pills
- "Others" genre toggle conditionally shows text input for custom genre specification
- Add form requires: title, genres (at least one), description (50-5000 chars), file (PDF/TXT/DOCX, max 10MB), author name (text input)
- Edit form allows: title, genres, description, status, quantity, optional file upload, optional cover image
- Book file validation: must be PDF, TXT, or DOCX; max 10MB
- Cover image validation: must be JPG or PNG; max 5MB
- Cover image preview displayed when selected (blob URL)
- AI Summary generation with three style options: short, medium, detailed (disabled during generation) [REBUILD NOTE: behind AiGate]
- AI summary replaces description textarea with generated text
- "Use Summary" button accepts generated summary (shows success toast for 2.5s, resets after)
- AI error handling shows inline error message
- Quantity field defaults to 1, accepts numbers >= 1
- History button opens modal with version history for that book
- History modal shows action, timestamp, and field-level changes (before/after values)
- Description changes summarized to 220 chars in history view
- Delete button opens confirmation modal ("Delete... This cannot be undone")
- Bulk delete modal shows count of books being deleted
- Bulk edit modal with optional Status and Quantity fields
- Download current file and view current cover buttons in edit form (if book has existing file/cover) [REBUILD NOTE: window.open at line 732 → authenticated apiClient blob download]
- All forms have FormData payload handling for files
- Form closing cancels all pending operations
- Modal overlay click outside (when not loading) closes modal
- Success/error messages display inline and auto-clear after 2.5s (success) or persist (error)
- Refresh button reloads book list without filters reset

### STORAGE
- None

### API
- librarianService.getAllUsers({ role: 'AUTHOR', active: true }): called on mount to load author list
- bookService.getManageBooks(params): params = { status?, source?, genre?, author?, query? }, called on mount and filter changes, returns books array
- bookService.generateBookSummary({ title, genres: [], style, file }): called on summary generation, returns { summary: string }
- bookService.createLibrarianBook(formData): formData contains title, genres[], description, quantity, authorName, file, coverImage, called on add submit
- bookService.updateLibrarianBook(bookId, formData): formData contains title, genres[], description, quantity, status, file?, coverImage?, called on edit submit
- bookService.deleteLibrarianBook(bookId): called on delete confirm
- bookService.bulkDeleteBooks(bookIds: []): called on bulk delete confirm
- bookService.bulkUpdateBooks({ bookIds: [], status?, quantity? }): called on bulk edit apply
- bookService.getBookHistory(bookId): called when opening history modal, returns history records array

## ManageOwnProfile.jsx

### BEHAVIORS
- Profile avatar circle with initials fallback (uppercase first letter of fullName)
- Click avatar to upload new profile picture (JPG/PNG, max 2MB)
- Avatar upload shows "Uploading..." text while in progress
- Avatar error/success messages display inline, success auto-clears after 2.5s
- Read-only fields: Username, Role (both disabled inputs)
- Editable fields: Full Name, Employee ID
- Password change section: Current Password (required for any profile update), New Password (optional), Confirm New Password
- Password change validation: passwords must match, must meet strength requirements if provided
- Password strength meter displays only when new password field has value
- Current password required for any profile save
- Profile edit requires confirmation dialog
- If password changed, forces logout and removes token from localStorage
- On successful profile update, librarianInfo state updated with new fullName
- Loading state on mount shows "Loading profile..."
- Success message persists until next action
- Error message displays and persists until next action

### STORAGE
- None

### API
- librarianService.getProfile(userId): called on mount, returns { username, role, fullName, employeeId }
- authAPI.uploadAvatar(userId, formData): called on avatar file select, formData contains 'avatar' file
- getAvatarUrl(userId): utility to construct avatar image URL, called on mount [REBUILD NOTE: becomes authenticated blob via AuthImage]
- librarianService.updateProfile(userId, { fullName, employeeId, currentPassword, password? }): called on profile save, returns { user: { fullName, ... }, passwordChanged: boolean }

## BorrowedBooksRecord.jsx

### BEHAVIORS
- Borrowing records table with columns: Book Title, Borrower Username, Borrow Date, Due Date, Return Date, Status, Overdue (Yes/No)
- Search by book title or borrower username
- Status filter: All Status, Active Borrowings, Overdue Borrowings, Returned
- Overdue only checkbox filters to show only overdue records
- Overdue borrowing records have CSS class 'overdue-row' for visual distinction
- Overdue status computed by comparing current time to due date (getDueDate helper)
- Status pills display with class name based on status (borrowed, returned, etc.)
- Refresh button reloads records
- Export CSV button downloads file named 'borrowed-books-records.csv' with columns: Book Title, Borrower Username, Borrow Date, Due Date, Return Date, Status, Overdue
- CSV escapes double quotes in values
- Empty state: "No borrowing records found"
- Records sorted by borrowedDate descending (most recent first)

### STORAGE
- None

### API
- borrowService.getAllBorrowingRecords(): called on mount, returns borrowing records array with user and book nested objects

## BookRequestsPanel.jsx

### BEHAVIORS
- Request cards display title, author, genre, keywords, status badge (Approved/Rejected/Pending), priority badge (Urgent shown only if URGENT)
- Requester information: single requester shows name with date, multiple requesters show count and list of names
- Requests grouped by title+author (case-insensitive); duplicates consolidated into one card showing requester count
- Request reason displayed with label "Reason: "
- Rejection reason displayed (if present) with label "Rejection reason: "
- Suggested alternatives shown as chips if catalog contains matching books (keyword-based title search, max 3)
- Request status filter: Pending, Approved, Rejected, All
- Search by title, author, keywords, requester name
- Analytics cards show: Top 3 requested authors (by frequency), Top 3 requested genres (by frequency), Summary Style selector (short/medium/detailed for downloads)
- Pending requests show "Approve All (N)" and "Reject All (N)" buttons if multiple requesters for same book
- Download & Approve button (if PENDING), Download button (if APPROVED)
- Download from URL section with text input and button (independent of auto-download)
- Priority toggle button: "Mark Urgent" / "Remove Urgent" (loading state shows "...")
- Download progress bar shows incremental progress (starts at 10%, increments randomly 6-12% every 350ms until 90%, then jumps to 100%)
- Download message shows: "Downloaded and added to the library" (if summary generated) or "Downloaded. Summary pending — use Generate Summary in Manage Books" (no summary)
- Alternative used message: "Alternative used: requested 'X', downloaded 'Y'" appended to base message
- Download error message shows suggested arXiv results (top 3 papers) with title, author, PDF URL, and "Download this result" button
- Suggested arXiv papers can be downloaded directly via handleDownloadFromUrl
- Resolve with alternative: suggested catalog books appear as chips, clicking passes bookId to resolveWithAlternative endpoint
- Approval/rejection confirmation modal with rejection reason textarea (required for rejection, max 500 chars)
- Modal shows count of requests being acted on if multiple
- Modal shows all requesters if acting on group
- Bulk action success: "N request(s) APPROVED/REJECTED successfully!"
- Partial failure: "N updated, M failed: [error message]"
- Action loading state disables all buttons in modal
- Results count shows: "N book(s) requested (M total request(s))"
- Empty state: "No [status] book requests" or "No requests match your search"
- Refresh button on toolbar
- [REBUILD NOTE: download feature is NOT AiGated — only the auto-description caption reflects AI availability]

### STORAGE
- None (URL inputs stored in local component state)

### API
- bookRequestService.getAllRequests(status?): called on statusFilter change and mount, returns { requests: [] }
- bookService.getAllBooks(): called on mount, returns all books for alternative suggestions
- bookRequestService.updateRequestStatus(requestId, { status: 'APPROVED'|'REJECTED', rejectionReason? }): called on approval/rejection confirm, returns updated request
- bookRequestService.updateRequestPriority(requestId, priority): called on priority toggle, priority = 'URGENT' or 'NORMAL'
- bookRequestService.downloadRequest(requestId, { summaryStyle?, sourceUrl?, downloadTitle?, downloadAuthor? }): called on download or download-from-URL, returns { summaryGenerated: boolean, requestedTitle, downloadedTitle, alternativeUsed: boolean, suggestedArxivResults: [] }
- bookRequestService.resolveWithAlternative(requestId, bookId): called when selecting alternative from catalog, returns { resolvedBookTitle }

## DownloadedBookStats.jsx

### BEHAVIORS
- Widget visibility toggle system: localStorage persists which charts/sections are visible
- Customize button toggles settings panel showing checkboxes for 7 widgets: Summary Cards, Portfolio Breakdown, Rating Distribution, Borrows per Book, Avg Rating per Book, Borrow Trends, Downloaded Books Table
- Export CSV button downloads 'downloaded-book-stats-[date].csv' with summary data, book details, and trend data
- Print/PDF button triggers browser print dialog
- Summary cards display: Total Books, Published, Pending Review, Rejected, Total Borrows, Total Reviews, Avg Rating (shows "N.N / 5" or "N/A")
- Portfolio Breakdown pie chart (donut style with inner radius) shows Published/Pending/Rejected distribution with percentages and legend
- Rating Distribution bar chart shows 1-5 star rating counts with color coding (red to green gradient)
- Borrows per Book horizontal bar chart shows top books by total borrows (sorted descending, truncated titles to 18 chars)
- Average Rating per Book bar chart shows top 10 books by rating (Y-axis domain 0-5, truncated titles)
- Borrow Trends line chart with monthly/weekly toggle, shows period and borrow count, X-axis rotated -35°
- Downloaded Books Detail table with columns: Title, Genre, Total Borrows, Active Borrows, Unique Readers, Avg Rating (with ★), Reviews, Published Date
- Table sorts by Total Borrows descending, shows only APPROVED books
- Charts use recharts library with ResponsiveContainer for responsive sizing
- Loading state: "Loading statistics…"
- Empty chart states: "No [data] yet" or "No [data] to show"
- Trend period toggle: Monthly, Weekly (button interface)

### STORAGE
- localStorage key 'librarian-downloaded-stats-widgets': JSON object mapping widget IDs to boolean visibility states, default all widgets enabled

### API
- bookService.getDownloadedBookStats(): called on mount, returns { summary: { totalBooks, publishedBooks, pendingBooks, rejectedBooks, totalBorrows, totalReviews, overallAverageRating }, books: [], ratingDistribution: { '1': count, '2': count, ... } }
- bookService.getDownloadedBookTrends(trendPeriod): called on mount and trendPeriod change, trendPeriod = 'monthly' or 'weekly', returns array of { period, count }

## NotificationBoard.jsx

### BEHAVIORS
- Notification list with filtering and search
- Category metadata: BOOK_SUBMISSION (info), USER_ACCOUNT (neutral), BORROWING (warning), ANNOUNCEMENT (neutral), GENERAL (neutral)
- Priority order: HIGH (0) > MEDIUM (1) > LOW (2)
- Sort order: by priority first, then by timestamp descending
- Search by title, message, or category (case-insensitive)
- Category filter: All Categories, Book Submission, User Account, Borrowing, Announcement, General
- View toggle: Active (undeleted) or Archived (deleted notifications)
- Summary strip shows category counts: Submissions, User updates, Borrowing, Announcements
- Unread pill shows count of unread notifications (only from active view)
- Notification cards show: category badge with color, priority badge (HIGH/MEDIUM/LOW), timestamp, title, message, tone metadata chip
- Individual notification read status: buttons show "Mark as Read" (if unread) or "Read" (if read, disabled)
- Archive/Unarchive buttons: Active view shows "Archive", Archived view shows "Unarchive"
- Read status managed via local state with saveLocalMap/loadLocalMap
- Deleted status managed via local state with saveLocalMap/loadLocalMap
- Mark All Read button marks all filtered notifications as read (syncs to localStorage)
- Unread count passed to parent component via onUnreadCountChange callback
- Notifications fetched with limit: 60
- Empty state: "No notifications found"
- Loading state: "Loading notifications..."
- Categories displayed with lowercase class names (category-book_submission, etc.)
- Notification key built from: id, notificationId, category, timestamp, title to ensure uniqueness

### STORAGE
- localStorage key 'librarianNotificationReadMap': JSON object mapping notification keys to boolean (true = read)
- localStorage key 'librarianNotificationDeletedMap': JSON object mapping notification keys to boolean (true = archived/deleted)

### API
- librarianService.getNotifications({ limit: 60 }): called on mount, returns notifications array

## PDFPreviewModal (shared component)

### BEHAVIORS
- Modal overlay with centered container, click outside (on overlay) closes modal
- Modal header shows book title or default "Book Preview"
- Close button (✕) and Close Preview button (at footer) both trigger onClose
- PDF loading state shows spinner and "Loading PDF..." message
- PDF error state shows "Error loading PDF: [error message]" with Close button
- Loads PDF from filePath via `/api/files/stream?filePath=...` endpoint with Bearer token authorization
- Blob URLs (filePath.startsWith('blob:')) are used directly without fetching
- PDF displayed in iframe with title attribute set to "Preview of [bookTitle]"
- Modal renders null if not isOpen
- URL revocation cleanup only for fetched URLs, not blob URLs
- Modal content area loads and displays PDF only when pdfUrl is set and not loading

### STORAGE
- None

### API
- GET `/api/files/stream?filePath=...`: called on mount if filePath is not a blob URL, expects PDF blob in response, requires Authorization header with Bearer token [REBUILD NOTE: route through apiClient with responseType blob]
