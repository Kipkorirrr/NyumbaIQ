import React from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from "@mui/material";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import NyumbaIQLogo from "./NyumbaIQLogo";

const money = amount => `KES ${Number(amount || 0).toLocaleString()}`;

export default function ReceiptModal({
  open,
  onClose,
  payment,
  paymentConfig = {},
  organizationName = ""
}) {
  if (!payment) return null;

  const tenantName = payment.tenant?.name || payment.name || "Tenant";
  const unitName = payment.unit?.number || payment.unit || "—";
  const propertyName = payment.property?.name || payment.property || "—";
  const billingMonth = payment.billingMonth || payment.month || "—";
  const items = Array.isArray(payment.items) && payment.items.length
    ? payment.items
    : [{ category: payment.paymentCategory || "PAYMENT", description: payment.type || "Payment", amount: payment.totalAmount || payment.amount }];
  const total = payment.totalAmount ?? payment.amount ?? items.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const receiptCode = payment.mpesaReceiptNumber || payment.receiptUrl || payment.manualProofReference || "—";
  const config = payment.paymentConfig || paymentConfig;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth className="receipt-dialog">
      <style>{`
        @media print {
          @page { margin: 14mm; }
          body * { visibility: hidden !important; }
          .receipt-print, .receipt-print * { visibility: visible !important; }
          .receipt-print { position: fixed !important; inset: 0 !important; width: 100% !important; padding: 0 !important; background: white !important; color: #0f172a !important; }
          .receipt-no-print, .MuiDialogTitle-root, .MuiDialogActions-root { display: none !important; }
          .MuiDialog-container, .MuiDialog-paper { display: block !important; max-width: none !important; margin: 0 !important; box-shadow: none !important; }
        }
      `}</style>
      <DialogTitle className="receipt-no-print">Payment receipt</DialogTitle>
      <DialogContent>
        <Box className="receipt-print" sx={{ color: "text.primary", py: 1 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
            <NyumbaIQLogo size={42} />
            <Typography variant="caption" color="text.secondary">OFFICIAL PAYMENT RECEIPT</Typography>
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" fontWeight={800}>{organizationName || "Property landlord"}</Typography>
          {config.accountName && <Typography variant="body2">Account name: {config.accountName}</Typography>}
          {config.kraPin && <Typography variant="body2">KRA PIN: {config.kraPin}</Typography>}
          <Stack direction="row" justifyContent="space-between" spacing={2} sx={{ mt: 2 }}>
            <Box>
              <Typography variant="caption" color="text.secondary">TENANT</Typography>
              <Typography fontWeight={700}>{tenantName}</Typography>
              <Typography variant="body2">{propertyName} · Unit {unitName}</Typography>
            </Box>
            <Box sx={{ textAlign: "right" }}>
              <Typography variant="caption" color="text.secondary">BILLING MONTH</Typography>
              <Typography fontWeight={700}>{billingMonth}</Typography>
              <Typography variant="body2">Receipt: {receiptCode}</Typography>
            </Box>
          </Stack>
          <Table size="small" sx={{ mt: 2 }}>
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell>Category</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item, index) => (
                <TableRow key={`${item.category}-${index}`}>
                  <TableCell>{item.description || item.category}</TableCell>
                  <TableCell>{item.category}</TableCell>
                  <TableCell align="right">{money(item.amount)}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={2}><Typography fontWeight={800}>Total paid</Typography></TableCell>
                <TableCell align="right"><Typography fontWeight={800}>{money(total)}</Typography></TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Box>
      </DialogContent>
      <DialogActions className="receipt-no-print">
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<PrintRoundedIcon />} onClick={() => window.print()}>Print / Save PDF</Button>
      </DialogActions>
    </Dialog>
  );
}
