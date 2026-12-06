
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../utils/api";
import "./css/OperatorCollections.css";

function formatMoney(paise) {
  return `₹${((paise || 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getReceivedAmount(invoice) {
  const paymentReceived = Number(invoice.amountPaidPaise || 0);
  const depositApplied = Number(invoice.securityDepositAppliedPaise || 0);

  return paymentReceived + depositApplied;
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusClass(status) {
  return status?.toLowerCase().replaceAll("_", "-") || "unknown";
}

// Load Razorpay Checkout script
function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}

function OperatorCollections() {
  const [invoices, setInvoices] = useState([]);
  const [stations, setStations] = useState([]);

  const [stationId, setStationId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [collectingId, setCollectingId] = useState(null);

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/invoices/operator", {
        params: {
          status,
          search: search.trim(),
        },
      });

      setInvoices(response.data.invoices || []);
      setStations(response.data.stations || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to fetch invoices"
      );
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const invoiceStationId =
        invoice.sessionId?.stationId?._id;

      const matchesStation =
        stationId === "ALL" || invoiceStationId === stationId;

      const searchText = search.trim().toLowerCase();

      const customer =
        invoice.userId || invoice.guestCustomerId;

      const matchesSearch =
        !searchText ||
        invoice.invoiceNumber?.toLowerCase().includes(searchText) ||
        customer?.name?.toLowerCase().includes(searchText) ||
        sessionReferenceMatches(invoice, searchText) ||
        invoice.sessionId?.chargerId?.chargerCode
          ?.toLowerCase()
          .includes(searchText);

      return matchesStation && matchesSearch;
    });
  }, [invoices, stationId, search]);

  const pendingInvoices = filteredInvoices.filter(
    (invoice) => (invoice.amountDuePaise || 0) > 0
  );

  const collectedAmount = filteredInvoices.reduce(
    (total, invoice) => total + getReceivedAmount(invoice),
    0
  );

  const pendingAmount = filteredInvoices.reduce(
    (total, invoice) => total + (invoice.amountDuePaise || 0),
    0
  );

  // CASH: record payment directly
  const collectCash = async (invoice) => {
    const amount = invoice.amountDuePaise || 0;

    if (amount <= 0) {
      setError("This invoice has no outstanding amount.");
      return;
    }

    const confirmed = window.confirm(
      `Collect ${formatMoney(amount)} using CASH for invoice ${invoice.invoiceNumber}?`
    );

    if (!confirmed) return;

    try {
      setCollectingId(invoice._id);
      setError("");
      setSuccess("");

      const response = await api.post(
        `/api/payments/walk-in/invoice/${invoice._id}/collect`,
        { paymentMethod: "CASH" }
      );

      setSuccess(
        response.data.message ||
          `${formatMoney(amount)} collected successfully using CASH.`
      );

      await fetchInvoices();
    } catch (err) {
      setError(
        err.response?.data?.message || "Cash collection failed"
      );
    } finally {
      setCollectingId(null);
    }
  };

  // UPI: create Razorpay order and open Checkout
  const collectUPI = async (invoice) => {
    const amount = invoice.amountDuePaise || 0;

    if (amount <= 0) {
      setError("This invoice has no outstanding amount.");
      return;
    }

    const confirmed = window.confirm(
      `Proceed to Razorpay Checkout for ${formatMoney(amount)} for invoice ${invoice.invoiceNumber}?`
    );

    if (!confirmed) return;

    try {
      setCollectingId(invoice._id);
      setError("");
      setSuccess("");

      // 1. Load Razorpay script
      const loaded = await loadRazorpayScript();

      if (!loaded) {
        throw new Error("Unable to load Razorpay Checkout.");
      }

      // 2. Create Razorpay order
      const orderResponse = await api.post(
        `/api/payments/walk-in/invoice/${invoice._id}/order`
      );

      const order = orderResponse.data;

      if (!order.orderId || !order.keyId) {
        throw new Error("Invalid Razorpay order response.");
      }

      const customer =
        invoice.userId || invoice.guestCustomerId || {};

      // 3. Open Razorpay Checkout
      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "EV Charging Station",
        description: `Invoice ${invoice.invoiceNumber}`,
        order_id: order.orderId,

        prefill: {
          name: customer.name || "",
          email: customer.email || "",
          contact: customer.phone || "",
        },

        notes: {
          invoiceId: invoice._id,
        },

        theme: {
          color: "#2563eb",
        },

        // 4. Verify successful payment on backend
        handler: async (razorpayResponse) => {
          try {
            const verifyResponse = await api.post(
              `/api/payments/walk-in/invoice/${invoice._id}/verify`,
              {
                razorpay_order_id:
                  razorpayResponse.razorpay_order_id,
                razorpay_payment_id:
                  razorpayResponse.razorpay_payment_id,
                razorpay_signature:
                  razorpayResponse.razorpay_signature,
              }
            );

            setSuccess(
              verifyResponse.data.message ||
                "UPI payment verified successfully."
            );

            await fetchInvoices();
          } catch (err) {
            console.error("Payment verification error:", err);

            setError(
              err.response?.data?.message ||
                "Payment verification failed. Please check the payment status."
            );

            await fetchInvoices();
          } finally {
            setCollectingId(null);
          }
        },

        modal: {
          ondismiss: () => {
            setCollectingId(null);
            setSuccess("");
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on("payment.failed", (response) => {
        setError(
          response.error?.description ||
            "Payment failed. Please try again."
        );
        setCollectingId(null);
      });

      razorpay.open();
    } catch (err) {
      console.error("Razorpay payment error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to initiate UPI payment."
      );

      setCollectingId(null);
    }
  };

  return (
    <div className="operator-collections">
      <div className="operator-collections-header">
        <div>
          <h2>Invoices & Collections</h2>
          <p>
            View completed walk-in invoices and collect outstanding
            payments.
          </p>
        </div>

        <button
          className="collections-refresh-btn"
          onClick={fetchInvoices}
          disabled={loading || collectingId !== null}
        >
          <i className="bi bi-arrow-clockwise"></i>
          Refresh
        </button>
      </div>

      {error && (
        <div className="collections-alert collections-alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="collections-alert collections-alert-success">
          {success}
        </div>
      )}

      {/* Summary */}
      <div className="collections-summary-grid">
        <div className="collections-summary-card">
          <div className="collections-summary-icon invoice-icon">
            <i className="bi bi-receipt"></i>
          </div>
          <div>
            <span>Total Invoices</span>
            <h3>{filteredInvoices.length}</h3>
          </div>
        </div>

        <div className="collections-summary-card">
          <div className="collections-summary-icon collected-icon">
            <i className="bi bi-cash-stack"></i>
          </div>
          <div>
            <span>Received Amount</span>
            <strong>
              {formatMoney(getReceivedAmount(invoice))}
            </strong>
          </div>
        </div>

        <div className="collections-summary-card">
          <div className="collections-summary-icon pending-icon">
            <i className="bi bi-wallet2"></i>
          </div>
          <div>
            <span>Outstanding Amount</span>
            <h3>{formatMoney(pendingAmount)}</h3>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="collections-filter-card">
        <div className="collections-filter-group">
          <label>Station</label>
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
          >
            <option value="ALL">All Assigned Stations</option>

            {stations.map((station) => (
              <option key={station._id} value={station._id}>
                {station.name} ({station.stationCode})
              </option>
            ))}
          </select>
        </div>

        <div className="collections-filter-group">
          <label>Search Invoice</label>
          <input
            type="text"
            placeholder="Invoice, customer, session or charger..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="collections-filter-group">
          <label>Invoice Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="UNPAID">Unpaid</option>
          </select>
        </div>
      </div>

      <div className="collections-list-heading">
        <h3>Walk-in Invoices</h3>
        <span>
          {pendingInvoices.length} invoice(s) with outstanding balance
        </span>
      </div>

      {loading ? (
        <div className="collections-empty">
          <div className="collections-spinner"></div>
          <p>Loading invoices...</p>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="collections-empty">
          <i className="bi bi-receipt-cutoff"></i>
          <h4>No invoices found</h4>
          <p>
            There are no invoices matching your selected filters.
          </p>
        </div>
      ) : (
        <div className="collections-list">
          {filteredInvoices.map((invoice) => {
            const session = invoice.sessionId;
            const customer =
              invoice.userId || invoice.guestCustomerId;

            const outstanding = invoice.amountDuePaise || 0;
            const isCollecting = collectingId === invoice._id;

            return (
              <div className="collection-card" key={invoice._id}>
                <div className="collection-card-header">
                  <div>
                    <span className="collection-reference-label">
                      INVOICE NUMBER
                    </span>
                    <h3>{invoice.invoiceNumber}</h3>
                  </div>

                  <span
                    className={`collection-status-badge ${getStatusClass(
                      invoice.status
                    )}`}
                  >
                    {invoice.status?.replaceAll("_", " ") || "UNKNOWN"}
                  </span>
                </div>

                <div className="collection-details-grid">
                  <div className="collection-detail">
                    <span>Customer</span>
                    <strong>{customer?.name || "—"}</strong>
                    <small>{customer?.email || ""}</small>
                    <small>{customer?.phone || ""}</small>
                  </div>

                  <div className="collection-detail">
                    <span>Session</span>
                    <strong>
                      {session?.sessionReference || "—"}
                    </strong>
                    <small>
                      {session?.vehicleId?.registrationNumber || "—"}
                    </small>
                  </div>

                  <div className="collection-detail">
                    <span>Station</span>
                    <strong>
                      {session?.stationId?.name || "—"}
                    </strong>
                    <small>
                      {session?.stationId?.stationCode || "—"}
                    </small>
                  </div>

                  <div className="collection-detail">
                    <span>Charger</span>
                    <strong>
                      {session?.chargerId?.chargerCode || "—"}
                    </strong>
                    <small>
                      {session?.chargerId?.powerKW
                        ? `${session.chargerId.powerKW} kW`
                        : "—"}
                    </small>
                  </div>
                </div>

                <div className="collection-card-bottom">
                  <div className="collection-amounts">
                    <div>
                      <span>Invoice date</span>
                      <strong>{formatDate(invoice.issuedAt)}</strong>
                    </div>

                    <div>
                      <span>Amount paid</span>
                      <strong>
                        {formatMoney(invoice.amountPaidPaise)}
                      </strong>
                    </div>

                    <div>
                      <span>Balance due</span>
                      <strong className="collection-due-amount">
                        {formatMoney(outstanding)}
                      </strong>
                    </div>
                  </div>

                  {outstanding > 0 && (
                    <div className="collection-actions">
                      <button
                        className="collect-cash-btn"
                        onClick={() => collectCash(invoice)}
                        disabled={collectingId !== null}
                      >
                        <i className="bi bi-cash"></i>
                        {isCollecting
                          ? "Processing..."
                          : "Collect Cash"}
                      </button>

                      <button
                        className="collect-upi-btn"
                        onClick={() => collectUPI(invoice)}
                        disabled={collectingId !== null}
                      >
                        <i className="bi bi-qr-code"></i>
                        {isCollecting
                          ? "Opening Payment..."
                          : "Pay via UPI"}
                      </button>
                    </div>
                  )}

                  {outstanding <= 0 && (
                    <span className="collection-paid-label">
                      <i className="bi bi-check-circle-fill"></i>
                      Fully Paid
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Helper for searching session reference
function sessionReferenceMatches(invoice, searchText) {
  return invoice.sessionId?.sessionReference
    ?.toLowerCase()
    .includes(searchText);
}

export default OperatorCollections;
