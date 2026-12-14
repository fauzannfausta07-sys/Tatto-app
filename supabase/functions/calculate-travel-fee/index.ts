
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@^2/cors";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method tidak diizinkan." }),
      {
        status: 405,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }

  try {
    const { destinationLat, destinationLng } = await req.json();

    const homeLat = Number(Deno.env.get("HOME_LAT"));
    const homeLng = Number(Deno.env.get("HOME_LNG"));
    const rate = Number(Deno.env.get("TRAVEL_RATE") || "3000");

    if (
      !Number.isFinite(destinationLat) ||
      !Number.isFinite(destinationLng) ||
      !Number.isFinite(homeLat) ||
      !Number.isFinite(homeLng) ||
      destinationLat < -90 ||
      destinationLat > 90 ||
      destinationLng < -180 ||
      destinationLng > 180 ||
      rate <= 0
    ) {
      throw new Error("Koordinat atau konfigurasi ongkos tidak valid.");
    }

    const routeUrl =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${homeLng},${homeLat};${destinationLng},${destinationLat}` +
      `?overview=false`;

    const routeResponse = await fetch(routeUrl);

    if (!routeResponse.ok) {
      throw new Error("Gagal mengambil rute perjalanan.");
    }

    const routeData = await routeResponse.json();

    if (routeData.code !== "Ok" || !routeData.routes?.length) {
      throw new Error("Rute jalan raya tidak ditemukan.");
    }

    const distanceKm = routeData.routes[0].distance / 1000;
    const travelFee = Math.ceil(distanceKm * rate);

    return new Response(
      JSON.stringify({
        distance_km: Math.round(distanceKm * 100) / 100,
        travel_fee: travelFee,
        rate_per_km: rate,
        mode: "oneway",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error
          ? error.message
          : "Terjadi kesalahan.",
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
