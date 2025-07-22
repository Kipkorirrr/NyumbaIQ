import React, { useEffect, useState } from "react";
import api from "../../api.js"; // Path correct for src/components/Receipts/

export default function ReceiptList({ isTenant }) {
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    const endpoint = isTenant ? "/receipts/my" : "/receipts";
    api.get(endpoint).then(res => setReceipts(res.data)).catch(() => setReceipts([]));
  }, [isTenant]);

  return (
    <div>
      <h3>Receipts</h3>
      <ul>
        {receipts.map(r => (
          <li key={r._id}>
            <a href={r.downloadUrl} target="_blank" rel="noopener noreferrer">
              Download receipt for {new Date(r.date).toLocaleDateString()} ({r.amount})
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}