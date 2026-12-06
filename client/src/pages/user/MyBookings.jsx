
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";
import socket from "../../utils/socket";
import "./css/MyBookings.css";

const getId = (value) =>
  value && typeof value === "object" ? value._id : value;

const formatRupees = (paise) =>
  `₹${((Number(paise) || 0) / 100).toFixed(2)}`;

function MyBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);

  const fetchBookings = useCallback(async (showLoader = true) => {
  try {
    if (showLoader) setLoading(true);
    setError("");

    await api.get("/api/auth/me");

    const [bookingResult, invoiceResult, paymentResult] =
      await Promise.allSettled([
        api.get("/api/bookings/my-bookings"),
        api.get("/api/invoices/my-invoices"),
        api.get("/api/payments/my-payments"),
      ]);

    if (bookingResult.status === "rejected") {
      throw bookingResult.reason;
    }

    setBookings(bookingResult.value.data.bookings || []);

    setInvoices(
      invoiceResult.status === "fulfilled"
        ? invoiceResult.value.data.invoices || []
        : []
    );

    setPayments(
      paymentResult.status === "fulfilled"
        ? paymentResult.value.data.payments || []
        : []
    );
  } catch (err) {
    if (err.response?.status === 401) {
      navigate("/login", { replace: true });
      return;
    }

    setError(
      err.response?.data?.message ||
        "Unable to load your bookings."
    );
  } finally {
    if (showLoader) setLoading(false);
  }
}, [navigate]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    const handleBookingUpdate = () => {
      fetchBookings(false);
    };

    socket.on("booking:created", handleBookingUpdate);
    socket.on("booking:updated", handleBookingUpdate);

    return () => {
      socket.off("booking:created", handleBookingUpdate);
      socket.off("booking:updated", handleBookingUpdate);
    };
  }, [fetchBookings]);

  useEffect(() => {
    if (!selectedBooking) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSelectedBooking(null);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [selectedBooking]);

  const formatDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const formatSlotDate = (date) => {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getStatusClass = (status) => {
    const classes = {
      CONFIRMED: "booking-status-confirmed",
      PENDING_PAYMENT: "booking-status-pending",
      CHECKED_IN: "booking-status-checked-in",
      COMPLETED: "booking-status-completed",
      CANCELLED: "booking-status-cancelled",
      EXPIRED: "booking-status-expired",
      NO_SHOW: "booking-status-no-show",
    };

    return classes[status] || "booking-status-default";
  };

  const getRefundStatus = (payment) => {
    if (
      payment?.status === "REFUNDED" ||
      payment?.settlementStatus === "COMPLETED"
    ) {
      return "Refund completed";
    }

    if (
      payment?.status === "FAILED" ||
      payment?.settlementStatus === "FAILED"
    ) {
      return "Refund failed - support is reviewing it";
    }

    return "Refund processing";
  };

  const handleCancel = async (booking) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(booking._id);

      await api.patch(`/api/bookings/${booking._id}/cancel`, {
        reason: "Cancelled by EV Owner",
      });

      alert("Booking cancelled successfully.");
      setSelectedBooking(null);
      await fetchBookings();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          "Unable to cancel booking."
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleCheckIn = async (booking) => {
    const confirmed = window.confirm(
      "Are you at the charging station and ready to check in?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(booking._id);

      await api.post(
        `/api/bookings/${booking._id}/check-in`
      );

      alert("Check-in successful. You can now start charging.");
      await fetchBookings();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          "Unable to check in."
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleStartCharging = async (booking) => {
    const confirmed = window.confirm(
      "Start charging using your reserved charger?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(booking._id);

      const chargerId =
        booking.charger?._id ||
        booking.chargerId?._id ||
        booking.chargerId ||
        booking.charger;

      if (!chargerId) {
        alert("Reserved charger information is missing.");
        return;
      }

      if (!booking.bookingReference) {
        alert("Booking reference is missing.");
        return;
      }

      await api.post("/api/charging-sessions/start", {
        bookingReference: booking.bookingReference,
        chargerId,
      });

      alert("Charging session started successfully.");
      navigate("/user/sessions");
    } catch (err) {
      alert(
        err.response?.data?.message ||
          "Unable to start charging session."
      );
    } finally {
      setActionLoading("");
    }
  };

  const getBookingPayments = (booking) => {
    const bookingInvoices = invoices.filter(
      (invoice) =>
        String(getId(invoice.bookingId)) === String(booking._id)
    );

    const bookingPayments = payments.filter(
      (payment) =>
        String(getId(payment.bookingId)) === String(booking._id) ||
        bookingInvoices.some(
          (invoice) =>
            String(getId(payment.invoiceId)) === String(invoice._id)
        )
    );

    return {
      bookingInvoices,
      depositPayments: bookingPayments.filter(
        (payment) => payment.paymentType === "SECURITY_DEPOSIT"
      ),
      bookingRefunds: bookingPayments.filter(
        (payment) =>
          payment.paymentType === "REFUND" && !payment.invoiceId
      ),
      bookingPayments,
    };
  };

  const activeBookings = bookings.filter((booking) =>
    ["CONFIRMED", "CHECKED_IN", "PENDING_PAYMENT"].includes(
      booking.status
    )
  );

  const completedCount = bookings.filter(
    (booking) => booking.status === "COMPLETED"
  ).length;

  const inactiveCount = bookings.filter((booking) =>
    ["CANCELLED", "EXPIRED", "NO_SHOW"].includes(booking.status)
  ).length;

  const openBookingDetails = (booking) => {
    setSelectedBooking(booking);
  };

  const closeBookingDetails = () => {
    setSelectedBooking(null);
  };

  const getStationAddress = (booking) => {
    return [
      booking.stationId?.address?.street,
      booking.stationId?.address?.city,
      booking.stationId?.address?.state,
      booking.stationId?.address?.postalCode,
    ]
      .filter(Boolean)
      .join(", ");
  };

  // Get invoice amount and payment status directly from invoice data.
  const getInvoiceDetails = (booking) => {
    const { bookingInvoices } = getBookingPayments(booking);

    if (bookingInvoices.length === 0) {
      return {
        generated: false,
        total: null,
        paymentStatus: "Not Generated",
      };
    }

    const total = bookingInvoices.reduce(
      (sum, invoice) =>
        sum + (Number(invoice.totalAmountPaise) || 0),
      0
    );

    const isPaid = bookingInvoices.every(
      (invoice) => invoice.status === "PAID"
    );

    return {
      generated: true,
      total,
      paymentStatus: isPaid ? "PAID" : "NOT PAID",
    };
  };

  const getVehicleName = (booking) => {
    return (
      booking.vehicleId?.vehicleName ||
      [
        booking.vehicleId?.manufacturer,
        booking.vehicleId?.model,
      ]
        .filter(Boolean)
        .join(" ") ||
      booking.vehicleId?.model ||
      "Vehicle"
    );
  };

  const getDepositStatus = (booking) => {
    const { depositPayments } = getBookingPayments(booking);

    return (
      depositPayments[0]?.status ||
      booking.depositStatus ||
      "Not available"
    );
  };

  const renderBookingStatus = (status) => (
    <span className={`booking-status ${getStatusClass(status)}`}>
      <span className="booking-status-dot" />
      {status?.replaceAll("_", " ") || "UNKNOWN"}
    </span>
  );

  const renderBookingActions = (booking) => {
    const status = booking.status;

    const canCancel =
      status === "CONFIRMED" &&
      booking.startAt &&
      new Date(booking.startAt) > new Date();

    const canCheckIn = status === "CONFIRMED";
    const canStartCharging = status === "CHECKED_IN";
    const isProcessing = actionLoading === booking._id;

    return (
      <div className="booking-row-actions">
        <button
          className="booking-view-button"
          onClick={() => openBookingDetails(booking)}
        >
          <i className="bi bi-eye" />
          View Details
        </button>

        {canCheckIn && (
          <button
            className="booking-action-button booking-action-primary"
            onClick={() => handleCheckIn(booking)}
            disabled={isProcessing}
          >
            {isProcessing ? "Processing..." : "Check In"}
          </button>
        )}

        {canStartCharging && (
          <button
            className="booking-action-button booking-action-primary"
            onClick={() => handleStartCharging(booking)}
            disabled={isProcessing}
          >
            {isProcessing ? "Starting..." : "Start Charging"}
          </button>
        )}

        {canCancel && (
          <button
            className="booking-action-button booking-action-danger"
            onClick={() => handleCancel(booking)}
            disabled={isProcessing}
          >
            Cancel
          </button>
        )}
      </div>
    );
  };

  const renderBookingModal = () => {
    if (!selectedBooking) return null;

    const booking = selectedBooking;
    const status = booking.status;

    const {
      bookingInvoices,
      depositPayments,
      bookingRefunds,
      bookingPayments,
    } = getBookingPayments(booking);

    const invoiceDetails = getInvoiceDetails(booking);
    const stationAddress = getStationAddress(booking);

    const isActive = [
      "CONFIRMED",
      "CHECKED_IN",
      "PENDING_PAYMENT",
    ].includes(status);

    return (
      <div
        className="booking-modal-overlay"
        onClick={closeBookingDetails}
      >
        <div
          className="booking-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="booking-modal-header">
            <div>
              <span className="booking-modal-eyebrow">
                RESERVATION INFORMATION
              </span>
              <h3 id="booking-modal-title">Booking Details</h3>
              <p>{booking.bookingReference || "Booking"}</p>
            </div>

            <button
              className="booking-modal-close"
              onClick={closeBookingDetails}
              aria-label="Close booking details"
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>

          <div className="booking-modal-body">
            <div className="booking-modal-status">
              {renderBookingStatus(status)}
            </div>

            <section className="booking-modal-section">
              <h4>
                <i className="bi bi-calendar-check" />
                Reservation Information
              </h4>

              <div className="booking-modal-grid">
                <div>
                  <span>Booking Reference</span>
                  <strong>{booking.bookingReference || "N/A"}</strong>
                </div>

                <div>
                  <span>Station</span>
                  <strong>
                    {booking.stationId?.name || "Not available"}
                  </strong>
                </div>

                <div>
                  <span>Station Code</span>
                  <strong>
                    {booking.stationId?.stationCode || "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Vehicle</span>
                  <strong>{getVehicleName(booking)}</strong>
                </div>

                <div>
                  <span>Registration Number</span>
                  <strong>
                    {booking.vehicleId?.registrationNumber || "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Charger Code</span>
                  <strong>
                    {booking.chargerId?.chargerCode ||
                      booking.charger?.chargerCode ||
                      "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Connector Type</span>
                  <strong>
                    {booking.chargerId?.connectorType ||
                      booking.charger?.connectorType ||
                      "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Power</span>
                  <strong>
                    {booking.chargerId?.powerKW ||
                      booking.charger?.powerKW
                      ? `${booking.chargerId?.powerKW || booking.charger?.powerKW} kW`
                      : "N/A"}
                  </strong>
                </div>

                <div>
                  <span>Start Time</span>
                  <strong>{formatDate(booking.startAt)}</strong>
                </div>

                <div>
                  <span>End Time</span>
                  <strong>{formatDate(booking.endAt)}</strong>
                </div>
              </div>

              {stationAddress && (
                <div className="booking-modal-address">
                  <i className="bi bi-geo-alt" />
                  <span>{stationAddress}</span>
                </div>
              )}
            </section>

            <section className="booking-modal-section">
              <h4>
                <i className="bi bi-wallet2" />
                Payment & Invoice Details
              </h4>

              <div className="booking-modal-payment-summary">
                <div>
                  <span>Security Deposit</span>
                  <strong>
                    {formatRupees(
                      booking.securityDepositPaise ?? 20000
                    )}
                  </strong>
                </div>

                <div>
                  <span>Deposit Payment Status</span>
                  <strong>
                    {getDepositStatus(booking).replaceAll("_", " ")}
                  </strong>
                </div>

                <div>
                  <span>Total Invoice Amount</span>
                  <strong>
                    {invoiceDetails.generated
                      ? formatRupees(invoiceDetails.total)
                      : "Not Generated"}
                  </strong>

                  {invoiceDetails.generated && (
                    <span
                      className={`booking-payment-status ${
                        invoiceDetails.paymentStatus === "PAID"
                          ? "invoice-paid"
                          : "invoice-unpaid"
                      }`}
                    >
                      {invoiceDetails.paymentStatus}
                    </span>
                  )}
                </div>
              </div>

              {depositPayments.length > 0 && (
                <div className="booking-modal-subsection">
                  <h5>Deposit Transactions</h5>

                  {depositPayments.map((payment) => (
                    <div
                      className="booking-modal-transaction"
                      key={payment._id}
                    >
                      <div>
                        <span>Deposit Payment</span>
                        <strong>
                          {formatRupees(payment.amountPaise)}
                        </strong>
                      </div>
                      <span className="booking-transaction-status">
                        {payment.status || "Unavailable"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {bookingRefunds.length > 0 && (
                <div className="booking-modal-subsection">
                  <h5>Booking Deposit Refunds</h5>

                  {bookingRefunds.map((refund) => (
                    <div
                      className="booking-modal-refund"
                      key={refund._id}
                    >
                      <div className="booking-modal-transaction">
                        <div>
                          <span>Refund Amount</span>
                          <strong className="payment-success">
                            {formatRupees(refund.amountPaise)}
                          </strong>
                        </div>
                        <span className="booking-transaction-status">
                          {getRefundStatus(refund)}
                        </span>
                      </div>

                      <p>
                        {refund.refundReason ||
                          refund.refundReference ||
                          "Booking deposit refund"}
                      </p>

                      {refund.refundReference && (
                        <small>
                          Reference: {refund.refundReference}
                        </small>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {status === "CANCELLED" &&
                bookingRefunds.length === 0 && (
                  <p className="booking-payment-note">
                    Refund details are not available yet. Check your
                    payment history for the latest status.
                  </p>
                )}

              {bookingInvoices.length > 0 && (
                <div className="booking-modal-subsection">
                  <h5>Related Invoices</h5>

                  {bookingInvoices.map((invoice) => {
                    const invoiceRefunds = bookingPayments.filter(
                      (payment) =>
                        payment.paymentType === "REFUND" &&
                        String(getId(payment.invoiceId)) ===
                          String(invoice._id)
                    );

                    return (
                      <div
                        key={invoice._id}
                        className="booking-invoice-item"
                      >
                        <div className="booking-invoice-heading">
                          <strong>
                            {invoice.invoiceNumber || "Invoice"}
                          </strong>
                          <span>{invoice.status || "UNKNOWN"}</span>
                        </div>

                        <div className="booking-invoice-values">
                          <div>
                            <span>Bill Amount</span>
                            <strong>
                              {formatRupees(invoice.totalAmountPaise)}
                            </strong>
                          </div>

                          <div>
                            <span>Deposit Applied</span>
                            <strong>
                              {formatRupees(
                                invoice.securityDepositAppliedPaise
                              )}
                            </strong>
                          </div>

                          <div>
                            <span>Amount Due</span>
                            <strong>
                              {formatRupees(invoice.amountDuePaise)}
                            </strong>
                          </div>
                        </div>

                        {Number(invoice.depositRefundPaise) > 0 && (
                          <p className="payment-success invoice-refund">
                            Unused deposit refund:{" "}
                            {formatRupees(invoice.depositRefundPaise)}
                          </p>
                        )}

                        {invoiceRefunds.map((refund) => (
                          <p
                            key={refund._id}
                            className="booking-invoice-refund"
                          >
                            Refund: {formatRupees(refund.amountPaise)}
                            {" · "}
                            {getRefundStatus(refund)}
                          </p>
                        ))}

                        <button
                          className="bookings-btn bookings-btn-outline"
                          onClick={() =>
                            navigate(`/user/invoices/${invoice._id}`)
                          }
                        >
                          <i className="bi bi-receipt" />
                          View Invoice
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {bookingInvoices.length === 0 &&
                bookingRefunds.length === 0 &&
                depositPayments.length === 0 && (
                  <p className="booking-payment-note">
                    No additional payment or invoice details are
                    available for this booking.
                  </p>
                )}
            </section>

            {!isActive && (
              <div className="booking-inactive-note">
                <i className="bi bi-info-circle" />
                This booking is no longer active.
              </div>
            )}
          </div>

          <div className="booking-modal-footer">
            <button
              className="bookings-btn bookings-btn-secondary"
              onClick={closeBookingDetails}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="my-bookings-page">
        <div className="bookings-loading">
          <div className="spinner-border text-success" />
          <p>Loading your bookings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="my-bookings-page">
      <div className="bookings-page-header">
        <div>
          <div className="bookings-eyebrow">EV OWNER</div>
          <h2>My Bookings</h2>
          <p>View and manage your charging reservations.</p>
        </div>

        <div className="bookings-header-actions">
          <button
            className="bookings-btn bookings-btn-secondary"
            onClick={fetchBookings}
            disabled={loading}
          >
            <i className="bi bi-arrow-clockwise" />
            Refresh
          </button>

          <button
            className="bookings-btn bookings-btn-primary"
            onClick={() => navigate("/user/stations")}
          >
            <i className="bi bi-plus-lg" />
            Create Booking
          </button>
        </div>
      </div>

      {error && (
        <div className="bookings-error">
          <i className="bi bi-exclamation-circle" />
          <span>{error}</span>
          <button onClick={fetchBookings}>Try Again</button>
        </div>
      )}

      {!error && (
        <div className="booking-summary-grid">
          <div className="booking-summary-card">
            <div className="booking-summary-icon summary-icon-neutral">
              <i className="bi bi-calendar2-week" />
            </div>
            <div>
              <span>Total Bookings</span>
              <strong>{bookings.length}</strong>
            </div>
          </div>

          <div className="booking-summary-card">
            <div className="booking-summary-icon summary-icon-green">
              <i className="bi bi-broadcast" />
            </div>
            <div>
              <span>Active Bookings</span>
              <strong>{activeBookings.length}</strong>
            </div>
          </div>

          <div className="booking-summary-card">
            <div className="booking-summary-icon summary-icon-blue">
              <i className="bi bi-check2-circle" />
            </div>
            <div>
              <span>Completed</span>
              <strong>{completedCount}</strong>
            </div>
          </div>

          <div className="booking-summary-card">
            <div className="booking-summary-icon summary-icon-red">
              <i className="bi bi-x-circle" />
            </div>
            <div>
              <span>Cancelled / Expired</span>
              <strong>{inactiveCount}</strong>
            </div>
          </div>
        </div>
      )}

      {!error && bookings.length === 0 && (
        <div className="bookings-empty-state">
          <div className="bookings-empty-icon">
            <i className="bi bi-calendar-plus" />
          </div>
          <h3>No bookings yet</h3>
          <p>
            Find a charging station and reserve an available
            charger to get started.
          </p>
          <button
            className="bookings-btn bookings-btn-primary"
            onClick={() => navigate("/user/stations")}
          >
            <i className="bi bi-geo-alt" />
            Find Charging Stations
          </button>
        </div>
      )}

      {!error && bookings.length > 0 && (
        <div className="booking-list-section">
          <div className="booking-list-heading">
            <div>
              <h3>Your Reservations</h3>
              <p>
                {bookings.length} reservation
                {bookings.length !== 1 ? "s" : ""} found
              </p>
            </div>
          </div>

          <div className="booking-table-wrapper">
            <table className="booking-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Station / Charger</th>
                  <th>Slot Window</th>
                  <th>Deposit / Invoice</th>
                  <th>Status</th>
                  <th>Payment Details</th>
                </tr>
              </thead>

              <tbody>
                {bookings.map((booking) => {
                  const depositStatus = getDepositStatus(booking);
                  const invoiceDetails = getInvoiceDetails(booking);

                  return (
                    <tr className="booking-table-row" key={booking._id}>
                      <td data-label="Reference">
                        <div className="booking-reference-cell">
                          <strong>
                            {booking.bookingReference || "N/A"}
                          </strong>

                          <small className="booking-vehicle-line">
                            <i className="bi bi-car-front" />
                            {getVehicleName(booking)}
                            {" · "}
                            {booking.vehicleId?.registrationNumber ||
                              "Registration unavailable"}
                          </small>
                        </div>
                      </td>

                      <td data-label="Station / Charger">
                        <div className="booking-location-cell">
                          <strong>
                            {booking.stationId?.name ||
                              "Charging Station"}
                          </strong>

                          <span>
                            {booking.stationId?.stationCode ||
                              "No station code"}
                            {" · "}
                            {booking.chargerId?.chargerCode ||
                              "No charger"}
                          </span>

                          <small>
                            {booking.chargerId?.connectorType ||
                              "Connector unavailable"}
                            {(booking.chargerId?.powerKW ||
                              booking.charger?.powerKW) &&
                              ` · ${
                                booking.chargerId?.powerKW ||
                                booking.charger?.powerKW
                              } kW`}
                          </small>
                        </div>
                      </td>

                      <td data-label="Slot Window">
                        <div className="booking-slot-cell">
                          <strong>
                            {formatSlotDate(booking.startAt)}
                          </strong>
                          <span>
                            <i className="bi bi-arrow-down" />
                            {formatSlotDate(booking.endAt)}
                          </span>
                        </div>
                      </td>

                      <td data-label="Deposit / Invoice">
                        <div className="booking-amount-cell">
                          <div>
                            <span>Deposit</span>
                            <span>
                              <strong>
                                {formatRupees(
                                  booking.securityDepositPaise ?? 20000
                                )}
                              </strong>
                              &nbsp;&nbsp;
                              <small>
                                {depositStatus.replaceAll("_", " ")}
                              </small>
                            </span>
                          </div>

                          <div>
                            <span>Invoice</span>

                            {invoiceDetails.generated ? (
                              <span>
                                <strong>
                                  {formatRupees(invoiceDetails.total)}
                                </strong>
                                &nbsp;&nbsp;
                                <small
                                  className={
                                    invoiceDetails.paymentStatus === "PAID"
                                      ? "invoice-paid"
                                      : "invoice-unpaid"
                                  }
                                >
                                  {invoiceDetails.paymentStatus}
                                </small>
                              </span>
                            ) : (
                              <small className="invoice-not-generated">
                                Not Generated
                              </small>
                            )}
                          </div>
                        </div>
                      </td>

                      <td data-label="Status">
                        {renderBookingStatus(booking.status)}
                      </td>

                      <td data-label="Actions">
                        {renderBookingActions(booking)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {renderBookingModal()}
    </div>
  );
}

export default MyBookings;

// import { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import api from "../../utils/api";

// function MyBookings() {
//   const navigate = useNavigate();

//   const [bookings, setBookings] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [checkingAuth, setCheckingAuth] = useState(true);
//   const [error, setError] = useState("");
//   const [actionLoading, setActionLoading] = useState("");

//   const fetchBookings = async () => {
//     try {
//       setLoading(true);
//       setCheckingAuth(true);
//       setError("");

//       await api.get("/api/auth/me");

//       const response = await api.get("/api/bookings/my-bookings");

//       setBookings(response.data.bookings || []);
//     } catch (err) {
//       if (err.response?.status === 401) {
//         navigate("/login", { replace: true });
//         return;
//       }

//       setError(
//         err.response?.data?.message ||
//         "Unable to load your bookings."
//       );
//     } finally {
//       setCheckingAuth(false);
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchBookings();
//   }, []);

//   const formatDate = (date) => {
//     if (!date) return "Not available";

//     return new Date(date).toLocaleString("en-IN", {
//       dateStyle: "medium",
//       timeStyle: "short",
//     });
//   };

//   const getStatusClass = (status) => {
//     const classes = {
//       CONFIRMED: "bg-success",
//       PENDING_PAYMENT: "bg-warning text-dark",
//       CHECKED_IN: "bg-primary",
//       COMPLETED: "bg-secondary",
//       CANCELLED: "bg-danger",
//       EXPIRED: "bg-dark",
//     };

//     return classes[status] || "bg-secondary";
//   };

//   // Cancel booking
//   const handleCancel = async (booking) => {
//     const confirmed = window.confirm(
//       "Are you sure you want to cancel this booking?"
//     );

//     if (!confirmed) return;

//     try {
//       setActionLoading(booking._id);

//       await api.patch(`/api/bookings/${booking._id}/cancel`, {
//         reason: "Cancelled by EV Owner",
//       });

//       alert("Booking cancelled successfully.");
//       await fetchBookings();
//     } catch (err) {
//       alert(
//         err.response?.data?.message ||
//         "Unable to cancel booking."
//       );
//     } finally {
//       setActionLoading("");
//     }
//   };

//   // Check in
//   const handleCheckIn = async (booking) => {
//     const confirmed = window.confirm(
//       "Are you at the charging station and ready to check in?"
//     );

//     if (!confirmed) return;

//     try {
//       setActionLoading(booking._id);

//       await api.post(
//         `/api/bookings/${booking._id}/check-in`
//       );

//       alert("Check-in successful. You can now start charging.");

//       await fetchBookings();
//     } catch (err) {
//       alert(
//         err.response?.data?.message ||
//         "Unable to check in."
//       );
//     } finally {
//       setActionLoading("");
//     }
//   };

//   // Start charging session after check-in
//   // const handleStartCharging = async (booking) => {
//   //   const confirmed = window.confirm(
//   //     "Start charging using the vehicle assigned to this booking?"
//   //   );

//   //   if (!confirmed) return;

//   //   try {
//   //     setActionLoading(booking._id);

//   //     const response = await api.post(
//   //       "/api/charging-sessions/start",
//   //       {
//   //         bookingReference: booking.bookingReference,
//   //         chargerId: booking.charger?._id,
//   //       }
//   //     );

//   //     if (response.data.success) {
//   //       alert("Charging session started successfully.");

//   //       // Navigate to active sessions
//   //       navigate("/user/sessions");
//   //     } else {
//   //       alert(
//   //         response.data.message ||
//   //         "Unable to start charging."
//   //       );
//   //     }
//   //   } catch (err) {
//   //     alert(
//   //       err.response?.data?.message ||
//   //       "Unable to start charging session."
//   //     );
//   //   } finally {
//   //     setActionLoading("");
//   //   }
//   // };


// const handleStartCharging = async (booking) => {
//   const confirmed = window.confirm(
//     "Start charging using your reserved charger?"
//   );

//   if (!confirmed) return;

//   try {
//     setActionLoading(booking._id);

//     // Get charger ID from the booking automatically
//     const chargerId =
//       booking.charger?._id ||
//       booking.chargerId?._id ||
//       booking.chargerId ||
//       booking.charger;

//     if (!chargerId) {
//       alert("Reserved charger information is missing.");
//       return;
//     }

//     if (!booking.bookingReference) {
//       alert("Booking reference is missing.");
//       return;
//     }

//     await api.post("/api/charging-sessions/start", {
//       bookingReference: booking.bookingReference,
//       chargerId,
//     });

//     alert("Charging session started successfully.");

//     navigate("/user/sessions");

//   } catch (err) {
//     alert(
//       err.response?.data?.message ||
//       "Unable to start charging session."
//     );
//   } finally {
//     setActionLoading("");
//   }
// };

//   if (loading || checkingAuth) {
//     return (
//       <div className="container py-5 text-center">
//         <div className="spinner-border text-success"></div>
//         <p className="mt-2">Checking your account...</p>
//       </div>
//     );
//   }

//   return (
//     <div className="container-fluid py-4 px-3 px-md-4">

//       <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
//         <div>
//           <h3 className="fw-bold">
//             <i className="bi bi-calendar-check-fill text-success me-2"></i>
//             My Bookings
//           </h3>

//           <p className="text-muted mb-0">
//             View and manage your charging reservations.
//           </p>
//         </div>

//         <button
//           className="btn btn-success"
//           onClick={fetchBookings}
//         >
//           <i className="bi bi-arrow-clockwise me-2"></i>
//           Refresh
//         </button>
//       </div>

//       {error && (
//         <div className="alert alert-danger">
//           {error}
//         </div>
//       )}

//       {!error && bookings.length === 0 && (
//         <div className="card border-0 shadow-sm">
//           <div className="card-body text-center py-5">
//             <i className="bi bi-calendar-x text-muted fs-1"></i>

//             <h5 className="mt-3">No bookings yet</h5>

//             <p className="text-muted">
//               Find a charging station and book your first slot.
//             </p>

//             <button
//               className="btn btn-success"
//               onClick={() => navigate("/user/stations")}
//             >
//               Find Charging Stations
//             </button>
//           </div>
//         </div>
//       )}

//       <div className="row g-4">
//         {bookings.map((booking) => {
//           const status = booking.status;

//           const isUpcoming =
//             booking.startAt &&
//             new Date(booking.startAt) > new Date();

//           const canCancel =
//             status === "CONFIRMED" && isUpcoming;

//           const canCheckIn =
//             status === "CONFIRMED";

//           const canStartCharging =
//             status === "CHECKED_IN";

//           return (
//             <div className="col-12" key={booking._id}>
//               <div className="card border-0 shadow-sm">
//                 <div className="card-body p-4">

//                   <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
//                     <div>
//                       <h5 className="fw-bold mb-1">
//                         {booking.station?.name || "Charging Station"}
//                       </h5>

//                       <small className="text-muted">
//                         Booking Reference:{" "}
//                         {booking.bookingReference || "N/A"}
//                       </small>
//                     </div>

//                     <span
//                       className={`badge ${getStatusClass(status)} px-3 py-2`}
//                     >
//                       {status?.replaceAll("_", " ") || "UNKNOWN"}
//                     </span>
//                   </div>

//                   <hr />

//                   <div className="row g-3">

//                     <div className="col-md-4">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-car-front me-2"></i>
//                         Vehicle
//                       </p>

//                       <strong>
//                         {booking.vehicle?.vehicleName || "N/A"}
//                       </strong>

//                       <div className="small text-muted">
//                         {booking.vehicle?.registrationNumber || ""}
//                       </div>
//                     </div>

//                     <div className="col-md-4">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-ev-station me-2"></i>
//                         Charger
//                       </p>

//                       <strong>
//                         {booking.charger?.chargerCode || "N/A"}
//                       </strong>

//                       <div className="small text-muted">
//                         {booking.charger?.connectorType || ""}
//                       </div>
//                     </div>

//                     <div className="col-md-4">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-lightning-charge me-2"></i>
//                         Charging Power
//                       </p>

//                       <strong>
//                         {booking.charger?.powerKW
//                           ? `${booking.charger.powerKW} kW`
//                           : "N/A"}
//                       </strong>
//                     </div>

//                     <div className="col-md-6">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-calendar-event me-2"></i>
//                         Start Time
//                       </p>

//                       <strong>{formatDate(booking.startAt)}</strong>
//                     </div>

//                     <div className="col-md-6">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-calendar-check me-2"></i>
//                         End Time
//                       </p>

//                       <strong>{formatDate(booking.endAt)}</strong>
//                     </div>

//                     <div className="col-md-6">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-cash me-2"></i>
//                         Security Deposit
//                       </p>

//                       <strong>
//                         ₹{(
//                           (booking.securityDepositPaise || 20000) / 100
//                         ).toFixed(2)}
//                       </strong>
//                     </div>

//                     <div className="col-md-6">
//                       <p className="text-muted mb-1">
//                         <i className="bi bi-geo-alt me-2"></i>
//                         Station Location
//                       </p>

//                       <strong>
//                         {booking.station?.address?.city || "N/A"},{" "}
//                         {booking.station?.address?.state || ""}
//                       </strong>
//                     </div>

//                   </div>

//                   {(canCancel || canCheckIn || canStartCharging) && (
//                     <>
//                       <hr />

//                       <div className="d-flex flex-wrap gap-2">

//                         {canCheckIn && (
//                           <button
//                             className="btn btn-success"
//                             onClick={() => handleCheckIn(booking)}
//                             disabled={actionLoading === booking._id}
//                           >
//                             <i className="bi bi-check-circle me-2"></i>

//                             {actionLoading === booking._id
//                               ? "Processing..."
//                               : "Check In"}
//                           </button>
//                         )}

//                         {canStartCharging && (
//                           <button
//                             className="btn btn-primary"
//                             onClick={() => handleStartCharging(booking)}
//                             disabled={actionLoading === booking._id}
//                           >
//                             <i className="bi bi-lightning-charge-fill me-2"></i>

//                             {actionLoading === booking._id
//                               ? "Starting..."
//                               : "Start Charging"}
//                           </button>
//                         )}

//                         {canCancel && (
//                           <button
//                             className="btn btn-outline-danger"
//                             onClick={() => handleCancel(booking)}
//                             disabled={actionLoading === booking._id}
//                           >
//                             <i className="bi bi-x-circle me-2"></i>
//                             Cancel Booking
//                           </button>
//                         )}

//                       </div>
//                     </>
//                   )}

//                 </div>
//               </div>
//             </div>
//           );
//         })}
//       </div>
//     </div>
//   );
// }

// export default MyBookings;
