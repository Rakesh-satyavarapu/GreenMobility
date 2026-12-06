import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../utils/api";

const getId = (value) =>
  value && typeof value === "object" ? value._id : value;

const formatRupees = (paise) =>
  `₹${((Number(paise) || 0) / 100).toFixed(2)}`;

const getRefundStatus = (payment, invoice) => {
  if (payment?.status === "REFUNDED" || payment?.settlementStatus === "COMPLETED" ||
      invoice?.depositRefundStatus === "COMPLETED") {
    return { label: "Refund completed", className: "text-bg-success" };
  }
  if (payment?.status === "FAILED" || payment?.settlementStatus === "FAILED" ||
      invoice?.depositRefundStatus === "FAILED") {
    return { label: "Refund failed - support is reviewing it", className: "text-bg-danger" };
  }
  if (payment || ["PENDING", "PROCESSING"].includes(invoice?.depositRefundStatus)) {
    return { label: "Refund processing", className: "text-bg-warning" };
  }
  return { label: "Refund status unavailable", className: "text-bg-secondary" };
};

function MyInvoices() {
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/invoices/my-invoices");

      if (response.data.success) {
        setInvoices(response.data.invoices || []);
      } else {
        setError("Unable to load invoices");
      }

      // Payment history is supplementary. An unavailable payment endpoint
      // should not prevent the user from viewing their invoices.
      try {
        const paymentResponse = await api.get("/api/payments/my-payments");
        setPayments(
          paymentResponse.data.success ? paymentResponse.data.payments || [] : []
        );
      } catch {
        setPayments([]);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load invoices"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const getStatusBadge = (status) => {
    switch (status) {
      case "PAID":
        return "bg-success";
      case "UNPAID":
        return "bg-warning text-dark";
      case "GENERATED":
        return "bg-info text-dark";
      case "VOID":
        return "bg-danger";
      default:
        return "bg-secondary";
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="mt-3">Loading invoices...</p>
      </div>
    );
  }

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold">My Invoices</h2>
          <p className="text-muted mb-0">
            View your charging bills, deposit adjustments and refunds.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={fetchInvoices}
          disabled={loading}
        >
          <i className="bi bi-arrow-clockwise me-2" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      {!error && invoices.length === 0 ? (
        <div className="card shadow-sm border-0">
          <div className="card-body text-center py-5">
            <i className="bi bi-receipt fs-1 text-muted" />
            <h5 className="mt-3">No invoices found</h5>
            <p className="text-muted mb-0">
              Your invoices will appear here after charging sessions are completed.
            </p>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          {invoices.map((invoice) => {
            const stationName =
              invoice.stationId?.name || "Station details unavailable";

            const sessionReference =
              invoice.sessionId?.sessionReference || "N/A";

            const invoicePayments = payments.filter(
              (payment) =>
                String(getId(payment.invoiceId)) === String(invoice._id)
            );

            const chargingPayments = invoicePayments.filter(
              (payment) => payment.paymentType === "CHARGING_BILL"
            );

            const refundPayments = invoicePayments.filter(
              (payment) => payment.paymentType === "REFUND"
            );

            const latestRefund = refundPayments[0];
            const hasRefund =
              Number(invoice.depositRefundPaise || 0) > 0 ||
              Boolean(invoice.depositRefundPaymentId) ||
              refundPayments.length > 0;

            const refundStatus = getRefundStatus(latestRefund, invoice);

            return (
              <div className="col-12" key={invoice._id}>
                <div className="card border-0 shadow-sm">
                  <div className="card-body">
                    <div className="d-flex flex-wrap justify-content-between gap-3">
                      <div>
                        <h5 className="fw-bold mb-1">
                          {invoice.invoiceNumber}
                        </h5>
                        <p className="text-muted mb-1">
                          <i className="bi bi-geo-alt me-2" />
                          {stationName}
                        </p>
                        <small className="text-muted">
                          Session: {sessionReference}
                        </small>
                        {invoice.bookingId?.bookingReference && (
                          <div className="small text-muted mt-1">
                            Booking: {invoice.bookingId.bookingReference}
                          </div>
                        )}
                      </div>

                      <div className="text-md-end">
                        <span className={`badge ${getStatusBadge(invoice.status)}`}>
                          {invoice.status}
                        </span>
                        <h4 className="fw-bold mt-2 mb-0">
                          {formatRupees(invoice.totalAmountPaise)}
                        </h4>
                        <small className="text-muted">Total bill</small>
                      </div>
                    </div>

                    <hr />

                    <div className="row g-3">
                      <div className="col-6 col-md-4">
                        <small className="text-muted d-block">
                          Energy consumed
                        </small>
                        <strong>
                          {((invoice.energyConsumedWh || 0) / 1000).toFixed(2)} kWh
                        </strong>
                      </div>

                      <div className="col-6 col-md-4">
                        <small className="text-muted d-block">
                          Deposit adjusted
                        </small>
                        <strong className="text-success">
                          {formatRupees(invoice.securityDepositAppliedPaise)}
                        </strong>
                      </div>

                      <div className="col-6 col-md-4">
                        <small className="text-muted d-block">
                          Amount due
                        </small>
                        <strong className="text-danger">
                          {formatRupees(invoice.amountDuePaise)}
                        </strong>
                      </div>
                    </div>

                    {chargingPayments.length > 0 && (
                      <div className="alert alert-light border mt-3 mb-0">
                        <div className="fw-semibold mb-2">Invoice payments</div>
                        {chargingPayments.map((payment) => (
                          <div
                            key={payment._id}
                            className="d-flex justify-content-between flex-wrap gap-2 small"
                          >
                            <span>
                              Charging payment ({payment.paymentMethod || "Payment"})
                              - {payment.status || "Status unavailable"}
                            </span>
                            <strong>{formatRupees(payment.amountPaise)}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {hasRefund && (
                      <div className="alert alert-light border mt-3 mb-0">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div className="fw-semibold">
                            <i className="bi bi-arrow-counterclockwise me-2 text-success" />
                            Unused security deposit refund
                          </div>
                          <span className={`badge ${refundStatus.className}`}>
                            {refundStatus.label}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between mt-2">
                          <span className="text-muted small">
                            Amount returned to you
                          </span>
                          <strong className="text-success">
                            {formatRupees(invoice.depositRefundPaise)}
                          </strong>
                        </div>
                        <small className="text-muted d-block mt-1">
                          This is the unused portion of your booking deposit after
                          adjusting the actual charging bill.
                        </small>
                        {refundPayments.map((refund) => (
                          <div key={refund._id} className="small text-muted mt-2">
                            {refund.refundReason || refund.refundReference || "Deposit refund"}
                            {refund.failureReason ? ` — ${refund.failureReason}` : ""}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="d-flex justify-content-end mt-3">
                      <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => navigate(`/user/invoices/${invoice._id}`)}
                      >
                        View Invoice
                        <i className="bi bi-arrow-right ms-2" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MyInvoices;



// import { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import api from "../../utils/api";

// function MyInvoices() {
//   const navigate = useNavigate();

//   const [invoices, setInvoices] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   const fetchInvoices = async () => {
//     try {
//       setLoading(true);
//       setError("");

//       const response = await api.get("/api/invoices/my-invoices");

//       if (response.data.success) {
//         setInvoices(response.data.invoices || []);
//       }
//     } catch (err) {
//       setError(
//         err.response?.data?.message || "Unable to load invoices"
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchInvoices();
//   }, []);

//   const formatRupees = (paise) =>
//     `₹${((paise || 0) / 100).toFixed(2)}`;

//   const getStatusBadge = (status) => {
//     switch (status) {
//       case "PAID":
//         return "bg-success";
//       case "UNPAID":
//         return "bg-warning text-dark";
//       case "GENERATED":
//         return "bg-info text-dark";
//       case "VOID":
//         return "bg-danger";
//       default:
//         return "bg-secondary";
//     }
//   };

//   if (loading) {
//     return (
//       <div className="container py-5 text-center">
//         <div className="spinner-border text-primary" />
//         <p className="mt-3">Loading invoices...</p>
//       </div>
//     );
//   }

//   return (
//     <div className="container py-4">
//       <div className="d-flex justify-content-between align-items-center mb-4">
//         <div>
//           <h2 className="fw-bold">My Invoices</h2>
//           <p className="text-muted mb-0">
//             View your charging bills and payment details.
//           </p>
//         </div>

//         <button
//           className="btn btn-outline-primary"
//           onClick={fetchInvoices}
//         >
//           <i className="bi bi-arrow-clockwise me-2" />
//           Refresh
//         </button>
//       </div>

//       {error && (
//         <div className="alert alert-danger">
//           {error}
//         </div>
//       )}

//       {!error && invoices.length === 0 ? (
//         <div className="card shadow-sm border-0">
//           <div className="card-body text-center py-5">
//             <i className="bi bi-receipt fs-1 text-muted" />
//             <h5 className="mt-3">No invoices found</h5>
//             <p className="text-muted mb-0">
//               Your invoices will appear here after charging sessions are completed.
//             </p>
//           </div>
//         </div>
//       ) : (
//         <div className="row g-3">
//           {invoices.map((invoice) => {
//             const stationName =
//               invoice.stationId?.name || "Station details unavailable";

//             const sessionReference =
//               invoice.sessionId?.sessionReference || "N/A";

//             return (
//               <div className="col-12" key={invoice._id}>
//                 <div className="card border-0 shadow-sm">
//                   <div className="card-body">
//                     <div className="d-flex flex-wrap justify-content-between gap-3">
//                       <div>
//                         <h5 className="fw-bold mb-1">
//                           {invoice.invoiceNumber}
//                         </h5>
//                         <p className="text-muted mb-1">
//                           <i className="bi bi-geo-alt me-2" />
//                           {stationName}
//                         </p>
//                         <small className="text-muted">
//                           Session: {sessionReference}
//                         </small>
//                       </div>

//                       <div className="text-md-end">
//                         <span
//                           className={`badge ${getStatusBadge(invoice.status)}`}
//                         >
//                           {invoice.status}
//                         </span>
//                         <h4 className="fw-bold mt-2 mb-0">
//                           {formatRupees(invoice.totalAmountPaise)}
//                         </h4>
//                         <small className="text-muted">
//                           Total bill
//                         </small>
//                       </div>
//                     </div>

//                     <hr />

//                     <div className="row g-3">
//                       <div className="col-6 col-md-4">
//                         <small className="text-muted d-block">
//                           Energy consumed
//                         </small>
//                         <strong>
//                           {(
//                             (invoice.energyConsumedWh || 0) / 1000
//                           ).toFixed(2)} kWh
//                         </strong>
//                       </div>

//                       <div className="col-6 col-md-4">
//                         <small className="text-muted d-block">
//                           Deposit adjusted
//                         </small>
//                         <strong className="text-success">
//                           {formatRupees(
//                             invoice.securityDepositAppliedPaise
//                           )}
//                         </strong>
//                       </div>

//                       <div className="col-6 col-md-4">
//                         <small className="text-muted d-block">
//                           Amount due
//                         </small>
//                         <strong className="text-danger">
//                           {formatRupees(invoice.amountDuePaise)}
//                         </strong>
//                       </div>
//                     </div>

//                     <div className="d-flex justify-content-end mt-3">
//                       <button
//                         className="btn btn-outline-primary btn-sm"
//                         onClick={() =>
//                           navigate(`/user/invoices/${invoice._id}`)
//                         }
//                       >
//                         View Invoice
//                         <i className="bi bi-arrow-right ms-2" />
//                       </button>
//                     </div>
//                   </div>
//                 </div>
//               </div>
//             );
//           })}
//         </div>
//       )}
//     </div>
//   );
// }

// export default MyInvoices;
