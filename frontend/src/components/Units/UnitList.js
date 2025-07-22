import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api";

export default function UnitList() {
  const [units, setUnits] = useState([]);

  useEffect(() => {
    api.get("/units").then(res => setUnits(res.data)).catch(() => setUnits([]));
  }, []);

  return (
    <div className="container">
      <h2>Units</h2>
      <Link to="/units/new"><button>Add Unit</button></Link>
      <ul>
        {units.map(u => (
          <li key={u._id}>
            {u.code} ({u.type}) - Rent: {u.rent} - {u.occupied ? "Occupied" : "Vacant"}
            <Link to={`/units/${u._id}/edit`} style={{marginLeft: 10}}>Edit</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}