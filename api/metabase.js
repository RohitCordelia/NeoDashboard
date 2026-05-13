export default async function handler(req, res) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const response = await fetch(
      "https://mb.cordeliacruises.com/api/card/240/query/json",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": process.env.METABASE_API_KEY,
        },
        body: JSON.stringify({ parameters: [] }),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: err });
    }

    const raw = await response.json();

    // Normalize: Metabase returns array of objects
    const rows = Array.isArray(raw) ? raw : [];

    const cleaned = rows.map((r) => ({
      total_refundable_cabin_fare: parseFloat(r["total_refundable_cabin_fare"]) || 0,
      cabin_fare_without_premium: parseFloat(r["cabin_fare_without_premium"]) || 0,
      premium_amount: parseFloat(r["premium_amount"]) || 0,
      request_payload_total_fare: parseFloat(r["request_payload → total_fare"] ?? r["request_payload_total_fare"]) || 0,
      booking_id: r["request_payload → booking_id"] ?? r["booking_id"] ?? "",
      policy_number: r["policy_number"] ?? "",
      booking_creation_date: r["Booking__creation_Date"] ?? r["booking_creation_date"] ?? "",
      booking_source: r["Booking__Source"] ?? r["booking_source"] ?? "",
      itinerary_start_time: r["Itineraries__start_time"] ?? r["itinerary_start_time"] ?? "",
      itinerary_name: r["Itineraries__name"] ?? r["itinerary_name"] ?? "",
    }));

    res.setHeader("Cache-Control", "s-maxage=1800, stale-while-revalidate");
    return res.status(200).json({ data: cleaned, fetchedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
