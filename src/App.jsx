
import { useEffect, useState } from "react";
import { supabase, supabaseReady } from "./supabase";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

// ==========================================
// KONFIGURASI INKFORM
// ==========================================

const DP_AMOUNT = 50000;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const BCA_ACCOUNT_NUMBER = "7773220630";
const BCA_ACCOUNT_NAME = "Fauzan Raishiva Fausta";

const DEFAULT_MAP_CENTER = [-6.9, 107.6];

const initialForm = {
  full_name: "",
  age: "",
  gender: "",
  whatsapp: "",
  address: "",
  location_type: "",
  location_landmark: "",
  location_contact: "",
  location_address: "",
  location_lat: null,
  location_lng: null,
  tattoo_description: "",
  body_location: "",
  body_side: "",
  additional_reference: "",
  preferred_date: "",
  preferred_time: "",
  allergy_answer: "",
  allergy_details: "",
  medical_answer: "",
  medical_details: "",
  skin_answer: "",
  skin_details: "",
  medication_answer: "",
  medication_details: "",
  pregnancy_status: "",
  previous_tattoo_reaction: "",
  fit_consent: false,
  truthful_health_consent: false,
  privacy_consent: false,
};

const formatRupiah = (value) =>
  "Rp" + Number(value || 0).toLocaleString("id-ID");

function getExtension(file) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };

  return extensions[file.type] || "file";
}

function makeBookingCode() {
  const random = crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, "").slice(0, 8)
    : Math.random().toString(36).slice(2, 10);

  return `INK-${random.toUpperCase()}`;
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

// ==========================================
// LEAFLET
// ==========================================

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

function MapUpdater({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.setView(position, Math.max(map.getZoom(), 15));
    }
  }, [position, map]);

  return null;
}

function MapClickHandler({ onChoose }) {
  useMapEvents({
    click(event) {
      onChoose(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

function Section({ number, title }) {
  return (
    <div className="section">
      <span>{number}</span>
      <h2>{title}</h2>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function YesNoField({
  label,
  value,
  onChange,
  details,
  onDetails,
  placeholder,
}) {
  return (
    <>
      <Field label={label}>
        <select
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Pilih jawaban</option>
          <option value="no">Tidak</option>
          <option value="yes">Ya</option>
        </select>
      </Field>

      {value === "yes" && (
        <Field label="Mohon jelaskan">
          <textarea
            required
            rows="2"
            value={details}
            onChange={(e) => onDetails(e.target.value)}
            maxLength="1500"
            placeholder={placeholder || "Jelaskan secara singkat..."}
          />
        </Field>
      )}
    </>
  );
}

// ==========================================
// MAIN APP
// ==========================================

function App() {
  const [page, setPage] = useState("booking");
  const [step, setStep] = useState(1);

  const [form, setForm] = useState(initialForm);

  const [designFile, setDesignFile] = useState(null);
  const [extraDesignFile, setExtraDesignFile] = useState(null);
  const [proof, setProof] = useState(null);

  const [tattooWidth, setTattooWidth] = useState("");
  const [tattooHeight, setTattooHeight] = useState("");
  const [tattooCount, setTattooCount] = useState("1");

  const [priceTiers, setPriceTiers] = useState([]);
  const [promotion, setPromotion] = useState(null);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [successBooking, setSuccessBooking] = useState(null);

  const [session, setSession] = useState(null);
  const [rows, setRows] = useState([]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [lookupName, setLookupName] = useState("");
  const [lookupWhatsapp, setLookupWhatsapp] = useState("");
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [selectedHistory, setSelectedHistory] = useState(null);

  const [mapPosition, setMapPosition] = useState(null);
  const [addressSearch, setAddressSearch] = useState("");
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");

  const [travelEstimate, setTravelEstimate] = useState(null);
  const [travelBusy, setTravelBusy] = useState(false);

  const [feeEdits, setFeeEdits] = useState({});
  const [finalPriceEdits, setFinalPriceEdits] = useState({});

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // ==========================================
  // HARGA DAN PROMO
  // ==========================================

  async function loadPricing() {
    try {
      const { data: tiers, error: tierError } = await supabase
        .from("tattoo_price_tiers")
        .select("*")
        .eq("is_active", true)
        .order("min_cm", { ascending: true });

      if (tierError) throw tierError;

      setPriceTiers(tiers || []);

      const { data: promo, error: promoError } = await supabase
        .from("tattoo_promotion_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (promoError) throw promoError;

      setPromotion(promo || null);
    } catch (error) {
      console.error("Gagal memuat harga tattoo:", error.message);
    }
  }

  useEffect(() => {
    if (supabaseReady) loadPricing();
  }, []);

  const maxTattooSize = Math.max(
    Number(tattooWidth) || 0,
    Number(tattooHeight) || 0
  );

  const matchedTier = priceTiers.find(
    (tier) =>
      maxTattooSize >= Number(tier.min_cm) &&
      maxTattooSize <= Number(tier.max_cm)
  );

  const estimatedPrice = matchedTier
    ? Number(matchedTier.price)
    : 0;

  const now = new Date();

  const promoIsActive =
    promotion?.is_active &&
    (!promotion.starts_at || new Date(promotion.starts_at) <= now) &&
    (!promotion.ends_at || new Date(promotion.ends_at) >= now);

  const promoDiscount = (() => {
    if (!promoIsActive || estimatedPrice <= 0) return 0;

    if (promotion.discount_type === "percent") {
      const percentage = Math.min(
        100,
        Math.max(0, Number(promotion.discount_value))
      );

      return Math.round((estimatedPrice * percentage) / 100);
    }

    return Math.min(
      estimatedPrice,
      Math.max(0, Number(promotion.discount_value))
    );
  })();

  const estimatedFinalPrice = Math.max(
    0,
    estimatedPrice - promoDiscount
  );

  const remainingPayment = Math.max(
    0,
    estimatedFinalPrice - DP_AMOUNT
  );

  const initialTransfer =
    DP_AMOUNT + Number(travelEstimate?.travel_fee || 0);

  // ==========================================
  // AUTH
  // ==========================================

  useEffect(() => {
    if (!supabaseReady) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, next) => setSession(next)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (page === "admin" && session) {
      loadAppointments();
    }
  }, [page, session]);

  // ==========================================
  // TRAVEL CALCULATOR
  // ==========================================

  async function calculateTravel(lat, lng) {
    setTravelBusy(true);
    setTravelEstimate(null);

    try {
      const { data, error } = await supabase.functions.invoke(
        "calculate-travel-fee",
        {
          body: {
            destinationLat: Number(lat),
            destinationLng: Number(lng),
          },
        }
      );

      if (error) throw error;

      if (!data || data.error) {
        throw new Error(data?.error || "Kalkulasi ongkos gagal.");
      }

      setTravelEstimate(data);
      setLocationMessage(
        "Lokasi berhasil dipilih dan ongkos perjalanan sudah dihitung."
      );
    } catch (err) {
      setLocationMessage(`Gagal menghitung ongkos: ${err.message}`);
    } finally {
      setTravelBusy(false);
    }
  }

  // ==========================================
  // LOCATION
  // ==========================================

  async function reverseGeocode(lat, lng) {
    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Reverse geocoding gagal.");
      }

      const data = await response.json();
      return data.display_name || "";
    } catch {
      return "";
    }
  }

  async function chooseLocation(lat, lng, knownAddress = "") {
    setLocationBusy(true);
    setLocationMessage("");

    setMapPosition([lat, lng]);

    setForm((prev) => ({
      ...prev,
      location_lat: lat,
      location_lng: lng,
    }));

    const address =
      knownAddress || (await reverseGeocode(lat, lng));

    if (address) {
      setForm((prev) => ({
        ...prev,
        location_lat: lat,
        location_lng: lng,
        location_address: address,
      }));

      setAddressSearch(address);
    }

    setLocationBusy(false);
    await calculateTravel(lat, lng);
  }

  async function searchAddress(e) {
    e?.preventDefault?.();

    if (!addressSearch.trim()) return;

    setLocationBusy(true);
    setLocationMessage("");

    try {
      const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(addressSearch.trim())}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Pencarian alamat gagal.");
      }

      const results = await response.json();

      if (!results.length) {
        throw new Error("Alamat tidak ditemukan.");
      }

      const result = results[0];

      await chooseLocation(
        Number(result.lat),
        Number(result.lon),
        result.display_name
      );
    } catch (err) {
      setLocationMessage(err.message);
    } finally {
      setLocationBusy(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Browser tidak mendukung GPS.");
      return;
    }

    setLocationBusy(true);
    setLocationMessage("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        await chooseLocation(
          position.coords.latitude,
          position.coords.longitude
        );

        setLocationBusy(false);
      },
      (error) => {
        setLocationBusy(false);

        setLocationMessage(
          error.code === 1
            ? "Izin lokasi ditolak. Izinkan akses lokasi di browser."
            : "GPS gagal didapat. Coba cari alamat manual."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }

  // ==========================================
  // FILE VALIDATION
  // ==========================================

  function validateImageFile(file, label = "Gambar") {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage(`${label} harus berupa JPG, PNG, atau WEBP.`);
      return false;
    }

    if (file.size > MAX_FILE_SIZE) {
      setMessage(`${label} maksimal 5 MB.`);
      return false;
    }

    return true;
  }

  function handleDesignFile(e) {
    const file = e.target.files?.[0];

    if (!file) {
      setDesignFile(null);
      return;
    }

    if (!validateImageFile(file, "Desain tattoo")) {
      e.target.value = "";
      setDesignFile(null);
      return;
    }

    setMessage("");
    setDesignFile(file);
  }

  function handleExtraDesignFile(e) {
    const file = e.target.files?.[0];

    if (!file) {
      setExtraDesignFile(null);
      return;
    }

    if (!validateImageFile(file, "Referensi tambahan")) {
      e.target.value = "";
      setExtraDesignFile(null);
      return;
    }

    setMessage("");
    setExtraDesignFile(file);
  }

  function handleProofFile(e) {
    const file = e.target.files?.[0];

    if (!file) {
      setProof(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage("Bukti transfer harus JPG, PNG, WEBP, atau PDF.");
      e.target.value = "";
      setProof(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setMessage("Ukuran bukti transfer maksimal 5 MB.");
      e.target.value = "";
      setProof(null);
      return;
    }

    setMessage("");
    setProof(file);
  }

  // ==========================================
  // VALIDASI SETIAP LANGKAH
  // ==========================================

  function validateStep(currentStep) {
    if (currentStep === 1) {
      if (
        !form.full_name.trim() ||
        !form.age ||
        !form.gender ||
        !form.whatsapp.trim()
      ) {
        setMessage("Lengkapi seluruh data pribadi yang wajib.");
        return false;
      }

      if (Number(form.age) < 18 || Number(form.age) > 120) {
        setMessage("Booking hanya dapat dilakukan oleh customer berusia minimal 18 tahun.");
        return false;
      }

      if (normalizePhone(form.whatsapp).length < 9) {
        setMessage("Nomor WhatsApp tidak valid.");
        return false;
      }

      return true;
    }

    if (currentStep === 2) {
      if (!form.preferred_date || !form.preferred_time) {
        setMessage("Pilih tanggal dan waktu appointment terlebih dahulu.");
        return false;
      }

      if (
        form.location_lat == null ||
        form.location_lng == null
      ) {
        setMessage("Pilih titik lokasi tattoo di peta terlebih dahulu.");
        return false;
      }

      if (travelBusy || !travelEstimate) {
        setMessage("Tunggu sampai ongkos perjalanan berhasil dihitung.");
        return false;
      }

      return true;
    }

    if (currentStep === 3) {
      if (!designFile) {
        setMessage("Upload gambar referensi tattoo terlebih dahulu.");
        return false;
      }

      if (
        !tattooWidth ||
        Number(tattooWidth) <= 0 ||
        Number(tattooWidth) > 100
      ) {
        setMessage("Masukkan lebar tattoo antara 0,1 sampai 100 cm.");
        return false;
      }

      if (
        !tattooHeight ||
        Number(tattooHeight) <= 0 ||
        Number(tattooHeight) > 100
      ) {
        setMessage("Masukkan tinggi tattoo antara 0,1 sampai 100 cm.");
        return false;
      }

      if (!form.body_location.trim()) {
        setMessage("Isi lokasi tubuh yang ingin ditattoo.");
        return false;
      }

      if (
        !tattooCount ||
        Number(tattooCount) < 1 ||
        Number(tattooCount) > 20
      ) {
        setMessage("Jumlah tattoo minimal 1 dan maksimal 20.");
        return false;
      }

      if (estimatedPrice <= 0) {
        setMessage("Ukuran tattoo belum masuk ke rentang harga yang tersedia.");
        return false;
      }

      return true;
    }

    if (currentStep === 4) {
      const requiredHealth = [
        form.allergy_answer,
        form.medical_answer,
        form.skin_answer,
        form.medication_answer,
      ];

      if (requiredHealth.some((value) => !value)) {
        setMessage("Jawab seluruh pertanyaan kesehatan yang wajib.");
        return false;
      }

      if (
        (form.allergy_answer === "yes" && !form.allergy_details.trim()) ||
        (form.medical_answer === "yes" && !form.medical_details.trim()) ||
        (form.skin_answer === "yes" && !form.skin_details.trim()) ||
        (form.medication_answer === "yes" && !form.medication_details.trim())
      ) {
        setMessage("Jelaskan pertanyaan kesehatan yang dijawab Ya.");
        return false;
      }

      if (!form.fit_consent || !form.truthful_health_consent) {
        setMessage("Centang kedua persetujuan kesehatan terlebih dahulu.");
        return false;
      }

      return true;
    }

    if (currentStep === 5) {
      if (!proof) {
        setMessage("Upload bukti transfer terlebih dahulu.");
        return false;
      }

      if (!form.privacy_consent) {
        setMessage("Centang persetujuan penggunaan data terlebih dahulu.");
        return false;
      }

      if (!travelEstimate) {
        setMessage("Ongkos perjalanan belum berhasil dihitung.");
        return false;
      }

      if (
        BCA_ACCOUNT_NUMBER === "ISI_NOMOR_REKENING_BCA" ||
        BCA_ACCOUNT_NAME === "ISI_NAMA_PEMILIK_REKENING"
      ) {
        setMessage("Rekening BCA belum dikonfigurasi.");
        return false;
      }

      return true;
    }

    return true;
  }

  function nextStep() {
    setMessage("");

    if (!validateStep(step)) return;

    setStep((prev) => Math.min(prev + 1, 5));

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function previousStep() {
    setMessage("");

    setStep((prev) => Math.max(prev - 1, 1));

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // ==========================================
  // SUBMIT BOOKING
  // ==========================================

  async function submitBooking(e) {
    e.preventDefault();
    setMessage("");

    if (!supabaseReady) {
      setMessage("Supabase belum dikonfigurasi.");
      return;
    }

    if (!validateStep(5)) return;

    setBusy(true);

    let uploadedProofPath = null;
    let uploadedDesignPath = null;
    let uploadedExtraPath = null;

    try {
      const { data: freshEstimate, error: routeError } =
        await supabase.functions.invoke("calculate-travel-fee", {
          body: {
            destinationLat: Number(form.location_lat),
            destinationLng: Number(form.location_lng),
          },
        });

      if (routeError) throw routeError;

      if (!freshEstimate || freshEstimate.error) {
        throw new Error(
          freshEstimate?.error || "Gagal memvalidasi ongkos."
        );
      }

      const id = crypto.randomUUID();
      const bookingCode = makeBookingCode();

      const designPath =
        `${id}/design.${getExtension(designFile)}`;

      const { error: designUploadError } = await supabase.storage
        .from("tattoo-designs")
        .upload(designPath, designFile, {
          upsert: false,
          contentType: designFile.type,
        });

      if (designUploadError) throw designUploadError;

      uploadedDesignPath = designPath;

      if (extraDesignFile) {
        const extraPath =
          `${id}/extra-design.${getExtension(extraDesignFile)}`;

        const { error: extraError } = await supabase.storage
          .from("tattoo-designs")
          .upload(extraPath, extraDesignFile, {
            upsert: false,
            contentType: extraDesignFile.type,
          });

        if (extraError) throw extraError;

        uploadedExtraPath = extraPath;
      }

      const proofPath =
        `${id}/payment-proof.${getExtension(proof)}`;

      const { error: proofUploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(proofPath, proof, {
          upsert: false,
          contentType: proof.type,
        });

      if (proofUploadError) throw proofUploadError;

      uploadedProofPath = proofPath;

      const payload = {
        id,
        booking_code: bookingCode,
        full_name: form.full_name.trim(),
        age: Number(form.age),
        gender: form.gender,
        whatsapp: form.whatsapp.trim(),
        address: form.address.trim(),

        location_type: form.location_type || null,
        location_landmark: form.location_landmark.trim() || null,
        location_contact: form.location_contact.trim() || null,
        location_address: form.location_address || null,
        location_lat: Number(form.location_lat),
        location_lng: Number(form.location_lng),

        route_distance_km: freshEstimate.distance_km,
        travel_fee: freshEstimate.travel_fee,

        tattoo_description: form.tattoo_description.trim() || null,
        tattoo_size: `${tattooWidth} x ${tattooHeight} cm`,
        body_location: form.body_location.trim(),
        body_side: form.body_side || null,
        tattoo_count: Number(tattooCount),
        additional_reference: form.additional_reference.trim() || null,

        tattoo_design_path: designPath,
        extra_design_path: uploadedExtraPath,

        tattoo_width_cm: Number(tattooWidth),
        tattoo_height_cm: Number(tattooHeight),
        tattoo_size_max_cm: maxTattooSize,
        tattoo_estimated_price: estimatedPrice,
        tattoo_promo_discount: promoDiscount,
        tattoo_promo_label:
          promoDiscount > 0 ? promotion?.title || null : null,
        tattoo_final_price: estimatedFinalPrice,

        preferred_date: form.preferred_date || null,
        preferred_time: form.preferred_time || null,

        allergy_answer: form.allergy_answer,
        allergy_details: form.allergy_details.trim() || null,
        medical_answer: form.medical_answer,
        medical_details: form.medical_details.trim() || null,
        skin_answer: form.skin_answer,
        skin_details: form.skin_details.trim() || null,
        medication_answer: form.medication_answer,
        medication_details: form.medication_details.trim() || null,
        pregnancy_status: form.pregnancy_status || null,
        previous_tattoo_reaction:
          form.previous_tattoo_reaction || null,

        fit_consent: form.fit_consent,
        truthful_health_consent: form.truthful_health_consent,
        privacy_consent: form.privacy_consent,

        payment_proof_path: proofPath,
        payment_status: "pending_verification",
        status: "pending",
      };

      const { error: insertError } = await supabase
        .from("appointments")
        .insert(payload);

      if (insertError) throw insertError;

      try {
        localStorage.setItem(
          "inkform_last_booking",
          JSON.stringify({
            booking_code: bookingCode,
            full_name: form.full_name.trim(),
            whatsapp: form.whatsapp.trim(),
          })
        );
      } catch {
        // Booking tetap berhasil walau browser tidak mengizinkan penyimpanan.
      }

      setSuccessBooking({
        bookingCode,
        fullName: form.full_name.trim(),
        whatsapp: form.whatsapp.trim(),
        transfer: DP_AMOUNT + Number(freshEstimate.travel_fee),
      });

      setPage("success");
      setMessage("");
      window.scrollTo({ top: 0, behavior: "smooth" });

    } catch (err) {
      if (uploadedProofPath) {
        await supabase.storage
          .from("payment-proofs")
          .remove([uploadedProofPath]);
      }

      const designPaths = [];

      if (uploadedDesignPath) designPaths.push(uploadedDesignPath);
      if (uploadedExtraPath) designPaths.push(uploadedExtraPath);

      if (designPaths.length) {
        await supabase.storage
          .from("tattoo-designs")
          .remove(designPaths);
      }

      setMessage(`Gagal mengirim appointment: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // CUSTOMER BOOKING HISTORY
  // ==========================================

  async function checkAppointment(e) {
    e.preventDefault();

    setMessage("");
    setLookupResults([]);
    setSelectedHistory(null);

    if (!lookupName.trim() || !lookupWhatsapp.trim()) {
      setMessage("Masukkan nama lengkap dan nomor WhatsApp.");
      return;
    }

    setLookupBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        "lookup_appointments_by_customer",
        {
          p_full_name: lookupName.trim(),
          p_whatsapp: lookupWhatsapp.trim(),
        }
      );

      if (error) throw error;

      const results = Array.isArray(data) ? data : [];

      if (!results.length) {
        setMessage("Booking tidak ditemukan. Periksa kembali nama dan nomor WhatsApp.");
      } else {
        setLookupResults(results);
      }
    } catch (err) {
      setMessage(`Gagal mengecek riwayat: ${err.message}`);
    } finally {
      setLookupBusy(false);
    }
  }

  // ==========================================
  // ADMIN
  // ==========================================

  async function signIn(e) {
    e.preventDefault();
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setPage("admin");
      setMessage("");
    }
  }

  async function loadAppointments() {
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setRows(data || []);
    }
  }

  async function changeStatus(id, status) {
    const { error } = await supabase
      .from("appointments")
      .update({ status })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Status appointment berhasil diperbarui.");
      loadAppointments();
    }
  }

  async function changePaymentStatus(id, payment_status) {
    const { error } = await supabase
      .from("appointments")
      .update({ payment_status })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Status pembayaran berhasil diperbarui.");
      loadAppointments();
    }
  }

  async function saveTravelFee(id, currentFee) {
    const value = Number(feeEdits[id] ?? currentFee);

    if (!Number.isInteger(value) || value < 0) {
      setMessage("Ongkos harus berupa angka bulat minimal 0.");
      return;
    }

    const { error } = await supabase
      .from("appointments")
      .update({ travel_fee: value })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Ongkos berhasil diperbarui.");
      loadAppointments();
    }
  }

  async function saveFinalPrice(id, currentPrice) {
    const value = Number(finalPriceEdits[id] ?? currentPrice);

    if (!Number.isInteger(value) || value < 0) {
      setMessage("Harga akhir harus berupa angka bulat minimal 0.");
      return;
    }

    const { error } = await supabase
      .from("appointments")
      .update({ tattoo_final_price: value })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Harga akhir tattoo berhasil diperbarui.");
      loadAppointments();
    }
  }

  // ==========================================
  // HAPUS APPOINTMENT
  // ==========================================

  async function deleteAppointment(row) {
    const confirmed = window.confirm(
      `Yakin ingin menghapus appointment ${row.full_name} (${row.booking_code})?\n\nData appointment tidak bisa dikembalikan.`
    );

    if (!confirmed) return;

    setBusy(true);
    setMessage("");

    try {
      // Hapus data appointment dari database
      const { error: deleteError } = await supabase
        .from("appointments")
        .delete()
        .eq("id", row.id);

      if (deleteError) throw deleteError;

      // Hapus desain utama dan referensi tambahan
      const designPaths = [
        row.tattoo_design_path,
        row.extra_design_path,
      ].filter(Boolean);

      let storageWarning = false;

      if (designPaths.length > 0) {
        const { error } = await supabase.storage
          .from("tattoo-designs")
          .remove(designPaths);

        if (error) {
          console.error("Gagal menghapus file desain:", error);
          storageWarning = true;
        }
      }

      // Hapus bukti transfer
      if (row.payment_proof_path) {
        const { error } = await supabase.storage
          .from("payment-proofs")
          .remove([row.payment_proof_path]);

        if (error) {
          console.error("Gagal menghapus bukti transfer:", error);
          storageWarning = true;
        }
      }

      await loadAppointments();

      setMessage(
        storageWarning
          ? "Appointment berhasil dihapus dari database, tetapi ada file Storage yang gagal dibersihkan."
          : "Appointment dan file terkait berhasil dihapus."
      );
    } catch (error) {
      setMessage(`Gagal menghapus appointment: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  // ==========================================
  // GOOGLE CALENDAR REMINDER
  // ==========================================

  function addGoogleCalendarReminder(row) {
    if (!row.preferred_date || !row.preferred_time) {
      setMessage("Tanggal dan waktu appointment belum tersedia.");
      return;
    }

    // Gunakan waktu lokal Asia/Jakarta untuk acara kalender.
    const [year, month, day] = row.preferred_date.split("-").map(Number);
    const [hour, minute] = row.preferred_time.split(":").map(Number);

    if (
      !year || !month || !day ||
      Number.isNaN(hour) || Number.isNaN(minute)
    ) {
      setMessage("Format tanggal atau waktu appointment tidak valid.");
      return;
    }

    const start = new Date(
      Date.UTC(year, month - 1, day, hour, minute)
    );

    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const formatCalendarDate = (date) => {
      return (
        date.getUTCFullYear() +
        String(date.getUTCMonth() + 1).padStart(2, "0") +
        String(date.getUTCDate()).padStart(2, "0") +
        "T" +
        String(date.getUTCHours()).padStart(2, "0") +
        String(date.getUTCMinutes()).padStart(2, "0") +
        "00"
      );
    };

    const details = [
      `Booking Code: ${row.booking_code || "-"}`,
      `Customer: ${row.full_name || "-"}`,
      `WhatsApp: ${row.whatsapp || "-"}`,
      `Desain: ${row.tattoo_description || "-"}`,
      `Ukuran: ${row.tattoo_size || "-"}`,
      `Lokasi tubuh: ${row.body_location || "-"}`,
      `Status pembayaran: ${row.payment_status || "-"}`,
      `Status appointment: ${row.status || "-"}`,
    ].join("\n");

    const location =
      row.location_address ||
      (
        row.location_lat != null && row.location_lng != null
          ? `https://www.google.com/maps?q=${row.location_lat},${row.location_lng}`
          : ""
      );

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `INKFORM Tattoo - ${row.full_name || "Appointment"}`,
      dates: `${formatCalendarDate(start)}/${formatCalendarDate(end)}`,
      details,
      location,
      ctz: "Asia/Jakarta",
    });

    window.open(
      `https://calendar.google.com/calendar/render?${params.toString()}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  // ==========================================
  // STORAGE FILE
  // ==========================================

  async function openStorageFile(bucket, path) {
    if (!path) {
      setMessage("File belum tersedia.");
      return;
    }

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, 60);

    if (error) {
      setMessage(error.message);
    } else {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPage("booking");
    setRows([]);
  }

  async function copyText(value, successText) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(successText);
    } catch {
      setMessage("Gagal menyalin. Silakan salin secara manual.");
    }
  }

  // ==========================================
  // SUPABASE NOT READY
  // ==========================================

  if (!supabaseReady) {
    return (
      <main className="shell">
        <header className="hero">
          <p className="eyebrow">CRUXONITY INK · TATTOO STUDIO</p>
          <h1>CRUXONITY <i>INK.</i></h1>
          <p className="intro">TURN YOUR STORY INTO A MASTERPIECE.</p>
        </header>

        <section className="panel">
          <h2>Hubungkan Supabase dulu</h2>
          <p>
            Buat file .env di folder project dan isi URL project serta
            anon/publishable key dari Supabase.
          </p>
        </section>
      </main>
    );
  }

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <main className="shell">
      <nav className="nav">
        <button className="brand" onClick={() => { setPage("booking"); setMessage(""); }} aria-label="CRUXONITY INK home">
          <span className="brand-mark">✦</span>
          <span>CRUXONITY <b>INK</b><small>APPOINTMENT</small></span>
        </button>

        <div>
          <button
            className={page === "booking" ? "navactive" : "navbtn"}
            onClick={() => {
              setPage("booking");
              setMessage("");
            }}
          >
            BOOKING
          </button>

          <button
            className={page === "check" ? "navactive" : "navbtn"}
            onClick={() => {
              setPage("check");
              setMessage("");
              setLookupResults([]);
              setSelectedHistory(null);
            }}
          >
            RIWAYAT APPOINTMENT
          </button>

          <button
            className={
              page === "admin" || page === "login"
                ? "navactive"
                : "navbtn"
            }
            onClick={() => {
              setPage(session ? "admin" : "login");
              setMessage("");
            }}
          >
            ADMIN
          </button>
        </div>
      </nav>

      {/* ======================================
          BOOKING
      ====================================== */}

      {page === "booking" && (
        <>
          <header className="hero">
            <div className="hero-copy">
              <p className="eyebrow">✦ EST. FOR YOUR NEXT CHAPTER · TATTOO STUDIO ✦</p>
              <h1>CRUXONITY <i>INK</i></h1>
              <p className="hero-tagline">TURN YOUR STORY INTO A MASTERPIECE.</p>
              <p className="intro">Custom tattoo, timeless craft. Wujudkan cerita personalmu melalui karya yang dibuat dengan ketelitian dan karakter.</p>
              <a className="hero-cta" href="#booking-form">BOOK AN APPOINTMENT <span>↗</span></a>
            </div>
            <div className="hero-stamp" aria-hidden="true"><span>GOOD<br/>INK<br/>LASTS</span><b>✦</b></div>
            <div className="hero-rule"><span>TRADITIONAL TATTOO CRAFT</span><span>MADE TO BE YOURS</span></div>
          </header>

          <form id="booking-form" className="panel form" onSubmit={submitBooking}>
            <div style={{ marginBottom: 28 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 12,
                  fontSize: 13,
                }}
              >
                <strong>LANGKAH {step} DARI 5</strong>
                <span>{Math.round((step / 5) * 100)}%</span>
              </div>

              <div style={{ display: "flex", gap: 7 }}>
                {[1, 2, 3, 4, 5].map((number) => (
                  <div
                    key={number}
                    style={{
                      height: 5,
                      flex: 1,
                      borderRadius: 10,
                      background:
                        number <= step
                          ? "#b8ff59"
                          : "rgba(255,255,255,0.15)",
                    }}
                  />
                ))}
              </div>
            </div>

            {/* STEP 1: DATA PRIBADI */}
            {step === 1 && (
              <>
                <Section number="01" title="Data pribadi" />

                <p className="hint">
                  Isi identitas kamu untuk keperluan appointment.
                  Semua kolom di bagian ini wajib diisi.
                </p>

                <Field label="Nama lengkap">
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) => update("full_name", e.target.value)}
                    maxLength="120"
                    placeholder="Nama lengkap sesuai identitas"
                  />
                </Field>

                <div className="grid">
                  <Field label="Umur">
                    <input
                      required
                      type="number"
                      min="18"
                      max="120"
                      value={form.age}
                      onChange={(e) => update("age", e.target.value)}
                      placeholder="Minimal 18 tahun"
                    />
                  </Field>

                  <Field label="Jenis kelamin">
                    <select
                      required
                      value={form.gender}
                      onChange={(e) => update("gender", e.target.value)}
                    >
                      <option value="">Pilih</option>
                      <option value="Laki-laki">Laki-laki</option>
                      <option value="Perempuan">Perempuan</option>
                      <option value="Memilih tidak menyebutkan">
                        Memilih tidak menyebutkan
                      </option>
                    </select>
                  </Field>
                </div>

                <Field label="Nomor WhatsApp aktif">
                  <input
                    required
                    type="tel"
                    value={form.whatsapp}
                    onChange={(e) => update("whatsapp", e.target.value)}
                    maxLength="30"
                    placeholder="08xxxxxxxxxx"
                  />
                </Field>
              </>
            )}

            {/* STEP 2: ALAMAT, LOKASI DAN JADWAL */}
            {step === 2 && (
              <>
                <Section number="02" title="Alamat, lokasi & jadwal" />

                <p className="hint">
                  Tentukan jadwal appointment dan titik lokasi tempat tattoo akan dilakukan.
                </p>

                <div className="grid">
                  <Field label="Tanggal appointment *">
                    <input
                      type="date"
                      value={form.preferred_date}
                      min={new Date().toLocaleDateString("en-CA")}
                      onChange={(e) => update("preferred_date", e.target.value)}
                      required
                    />
                  </Field>

                  <Field label="Waktu appointment *">
                    <input
                      type="time"
                      value={form.preferred_time}
                      onChange={(e) => update("preferred_time", e.target.value)}
                      required
                    />
                  </Field>
                </div>

                <div className="divider" />

                <Field label="Alamat lengkap (opsional)">
                  <textarea
                    rows="2"
                    value={form.address}
                    onChange={(e) => update("address", e.target.value)}
                    maxLength="500"
                    placeholder="Nama jalan, nomor rumah, RT/RW..."
                  />
                </Field>

                <Field label="Jenis lokasi (opsional)">
                  <select
                    value={form.location_type}
                    onChange={(e) => update("location_type", e.target.value)}
                  >
                    <option value="">Pilih jenis lokasi</option>
                    <option value="Rumah">Rumah</option>
                    <option value="Kos">Kos</option>
                    <option value="Apartemen">Apartemen</option>
                    <option value="Tempat kerja">Tempat kerja</option>
                    <option value="Tempat lain">Tempat lain</option>
                  </select>
                </Field>

                <Field label="Patokan lokasi / detail tambahan (opsional)">
                  <textarea
                    rows="2"
                    value={form.location_landmark}
                    onChange={(e) => update("location_landmark", e.target.value)}
                    maxLength="500"
                    placeholder="Contoh: rumah pagar hitam dekat minimarket..."
                  />
                </Field>

                <Field label="Nomor kontak di lokasi jika berbeda (opsional)">
                  <input
                    type="tel"
                    value={form.location_contact}
                    onChange={(e) => update("location_contact", e.target.value)}
                    maxLength="30"
                    placeholder="Nomor alternatif"
                  />
                </Field>

                <div className="location-search">
                  <input
                    value={addressSearch}
                    onChange={(e) => setAddressSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        searchAddress(e);
                      }
                    }}
                    placeholder="Cari alamat atau nama tempat..."
                  />

                  <button
                    type="button"
                    className="outline"
                    onClick={() => searchAddress()}
                    disabled={locationBusy}
                  >
                    CARI
                  </button>
                </div>

                <button
                  type="button"
                  className="outline gps-button"
                  onClick={useCurrentLocation}
                  disabled={locationBusy}
                >
                  ◎ GUNAKAN LOKASI GPS
                </button>

                <p className="hint">
                  Kamu juga bisa langsung mengetuk peta atau menggeser pin
                  untuk menentukan titik lokasi.
                </p>

                <div className="map-wrap">
                  <MapContainer
                    center={DEFAULT_MAP_CENTER}
                    zoom={12}
                    scrollWheelZoom
                    style={{ height: "360px", width: "100%" }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    <MapUpdater position={mapPosition} />

                    <MapClickHandler
                      onChoose={(lat, lng) => chooseLocation(lat, lng)}
                    />

                    {mapPosition && (
                      <Marker
                        position={mapPosition}
                        draggable
                        eventHandlers={{
                          dragend: (event) => {
                            const point = event.target.getLatLng();
                            chooseLocation(point.lat, point.lng);
                          },
                        }}
                      />
                    )}
                  </MapContainer>
                </div>

                {locationBusy && (
                  <p className="hint">Mencari lokasi...</p>
                )}

                {form.location_lat != null && form.location_lng != null && (
                  <div className="appointment">
                    <b>Titik lokasi berhasil dipilih</b>
                    <p>
                      Latitude: {Number(form.location_lat).toFixed(6)}
                    </p>
                    <p>
                      Longitude: {Number(form.location_lng).toFixed(6)}
                    </p>
                    <p>
                      <b>Alamat terdeteksi:</b>{" "}
                      {form.location_address || "Alamat otomatis tidak tersedia"}
                    </p>
                  </div>
                )}

                {locationMessage && (
                  <p className="message" role="status">
                    {locationMessage}
                  </p>
                )}

                {travelBusy && (
                  <p className="hint">
                    Menghitung jarak dan ongkos perjalanan...
                  </p>
                )}

                {travelEstimate && (
                  <div className="travel-estimate">
                    <p>
                      <span>Jarak sekali jalan</span>
                      <strong>{travelEstimate.distance_km} km</strong>
                    </p>

                    <p>
                      <span>Ongkos perjalanan</span>
                      <strong>{formatRupiah(travelEstimate.travel_fee)}</strong>
                    </p>

                    <small className="hint">
                      Ongkos dihitung satu kali jalan dari lokasi studio.
                    </small>
                  </div>
                )}
              </>
            )}

            {/* STEP 3: TATTOO DESIGN */}
            {step === 3 && (
              <>
                <Section number="03" title="Tattoo design" />

                <p className="hint">
                  Upload desain yang kamu inginkan dan tentukan ukuran
                  serta lokasi tubuh.
                </p>

                <Field label="Upload gambar referensi tattoo (wajib)">
                  <input
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleDesignFile}
                  />
                  <small className="hint">
                    JPG, PNG, WEBP · Maksimal 5 MB.
                  </small>
                </Field>

                {designFile && (
                  <p className="hint">
                    Desain dipilih: {designFile.name}
                  </p>
                )}

                <Field label="Deskripsi desain (opsional)">
                  <textarea
                    rows="3"
                    value={form.tattoo_description}
                    onChange={(e) =>
                      update("tattoo_description", e.target.value)
                    }
                    maxLength="2000"
                    placeholder="Ceritakan detail atau konsep desain..."
                  />
                </Field>

                <div className="grid">
                  <Field label="Lebar tattoo (cm)">
                    <input
                      required
                      type="number"
                      min="0.1"
                      max="100"
                      step="0.1"
                      value={tattooWidth}
                      onChange={(e) => setTattooWidth(e.target.value)}
                      placeholder="Contoh: 5"
                    />
                  </Field>

                  <Field label="Tinggi tattoo (cm)">
                    <input
                      required
                      type="number"
                      min="0.1"
                      max="100"
                      step="0.1"
                      value={tattooHeight}
                      onChange={(e) => setTattooHeight(e.target.value)}
                      placeholder="Contoh: 8"
                    />
                  </Field>
                </div>

                <Field label="Lokasi tubuh yang ingin ditattoo">
                  <input
                    required
                    value={form.body_location}
                    onChange={(e) => update("body_location", e.target.value)}
                    placeholder="Contoh: lengan bawah"
                    maxLength="120"
                  />
                </Field>

                <Field label="Sisi tubuh (opsional)">
                  <select
                    value={form.body_side}
                    onChange={(e) => update("body_side", e.target.value)}
                  >
                    <option value="">Tidak ditentukan</option>
                    <option value="Kiri">Kiri</option>
                    <option value="Kanan">Kanan</option>
                    <option value="Tengah">Tengah</option>
                  </select>
                </Field>

                <Field label="Jumlah tattoo">
                  <input
                    required
                    type="number"
                    min="1"
                    max="20"
                    value={tattooCount}
                    onChange={(e) => setTattooCount(e.target.value)}
                  />
                </Field>

                <Field label="Referensi tambahan (opsional)">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleExtraDesignFile}
                  />
                  <small className="hint">
                    JPG, PNG, WEBP · Maksimal 5 MB.
                  </small>
                </Field>

                {extraDesignFile && (
                  <p className="hint">
                    Referensi tambahan: {extraDesignFile.name}
                  </p>
                )}

                <Field label="Catatan khusus untuk artist (opsional)">
                  <textarea
                    rows="3"
                    value={form.additional_reference}
                    onChange={(e) =>
                      update("additional_reference", e.target.value)
                    }
                    maxLength="1500"
                    placeholder="Catatan tambahan..."
                  />
                </Field>

                <p className="hint">
                  Harga tattoo tidak ditampilkan selama pengisian form.
                  Estimasi dan rincian harga baru muncul di halaman pembayaran.
                </p>
              </>
            )}

            {/* STEP 4: KESEHATAN */}
            {step === 4 && (
              <>
                <Section number="04" title="Informasi kesehatan" />

                <p className="hint">
                  Informasi ini membantu artist mempersiapkan sesi tattoo
                  dengan lebih aman. Jawab dengan jujur.
                </p>

                <YesNoField
                  label="Apakah kamu memiliki riwayat alergi? (wajib)"
                  value={form.allergy_answer}
                  onChange={(v) => update("allergy_answer", v)}
                  details={form.allergy_details}
                  onDetails={(v) => update("allergy_details", v)}
                  placeholder="Contoh: lateks, antiseptik, obat, atau bahan tertentu..."
                />

                <YesNoField
                  label="Apakah kamu memiliki riwayat penyakit / kondisi kesehatan? (wajib)"
                  value={form.medical_answer}
                  onChange={(v) => update("medical_answer", v)}
                  details={form.medical_details}
                  onDetails={(v) => update("medical_details", v)}
                  placeholder="Jelaskan kondisi kesehatan yang perlu diketahui artist..."
                />

                <YesNoField
                  label="Apakah ada masalah pada kulit di area yang akan ditattoo? (wajib)"
                  value={form.skin_answer}
                  onChange={(v) => update("skin_answer", v)}
                  details={form.skin_details}
                  onDetails={(v) => update("skin_details", v)}
                  placeholder="Contoh: luka, iritasi, infeksi, ruam, atau kondisi kulit lainnya..."
                />

                <YesNoField
                  label="Apakah sedang mengonsumsi obat tertentu? (wajib)"
                  value={form.medication_answer}
                  onChange={(v) => update("medication_answer", v)}
                  details={form.medication_details}
                  onDetails={(v) => update("medication_details", v)}
                  placeholder="Tuliskan nama obat jika diketahui..."
                />

                <Field label="Apakah sedang hamil / menyusui? (opsional)">
                  <select
                    value={form.pregnancy_status}
                    onChange={(e) =>
                      update("pregnancy_status", e.target.value)
                    }
                  >
                    <option value="">Tidak ingin menjawab / tidak relevan</option>
                    <option value="Hamil">Hamil</option>
                    <option value="Menyusui">Menyusui</option>
                    <option value="Tidak">Tidak</option>
                  </select>
                </Field>

                <Field label="Pernah mengalami reaksi saat tattoo sebelumnya? (opsional)">
                  <select
                    value={form.previous_tattoo_reaction}
                    onChange={(e) =>
                      update("previous_tattoo_reaction", e.target.value)
                    }
                  >
                    <option value="">Belum dijawab</option>
                    <option value="Tidak pernah">Tidak pernah</option>
                    <option value="Pernah">Pernah</option>
                    <option value="Belum pernah tattoo">Belum pernah tattoo</option>
                  </select>
                </Field>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.fit_consent}
                    onChange={(e) => update("fit_consent", e.target.checked)}
                  />
                  Saya menyatakan sedang dalam kondisi tubuh yang fit
                  untuk menjalani sesi tattoo.
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.truthful_health_consent}
                    onChange={(e) =>
                      update("truthful_health_consent", e.target.checked)
                    }
                  />
                  Saya menyatakan seluruh informasi kesehatan yang saya
                  berikan adalah benar dan tidak ada yang sengaja disembunyikan.
                </label>
              </>
            )}

            {/* STEP 5: PEMBAYARAN */}
            {step === 5 && (
              <>
                <Section number="05" title="Pembayaran appointment" />

                <p className="hint">
                  Periksa rincian biaya sebelum melakukan transfer.
                  Booking akan diperiksa secara manual oleh admin INKFORM.
                </p>

                <div className="travel-estimate">
                  <h3>Ringkasan harga tattoo</h3>

                  <p>
                    <span>Ukuran lebar × tinggi</span>
                    <strong>{tattooWidth} × {tattooHeight} cm</strong>
                  </p>

                  <p>
                    <span>Ukuran terbesar</span>
                    <strong>{maxTattooSize} cm</strong>
                  </p>

                  <p>
                    <span>Jumlah tattoo</span>
                    <strong>{tattooCount}</strong>
                  </p>

                  <p>
                    <span>Harga tattoo</span>
                    <strong>{formatRupiah(estimatedPrice)}</strong>
                  </p>

                  {promoDiscount > 0 && (
                    <p>
                      <span>Promo {promotion?.title || ""}</span>
                      <strong>-{formatRupiah(promoDiscount)}</strong>
                    </p>
                  )}

                  <p className="travel-total">
                    <span>Estimasi harga tattoo setelah promo</span>
                    <strong>{formatRupiah(estimatedFinalPrice)}</strong>
                  </p>

                  <p>
                    <span>DP tattoo</span>
                    <strong>{formatRupiah(DP_AMOUNT)}</strong>
                  </p>

                  <p className="travel-total">
                    <span>Sisa tattoo saat pengerjaan</span>
                    <strong>{formatRupiah(remainingPayment)}</strong>
                  </p>
                </div>

                <p className="hint">
                  Harga tersebut merupakan estimasi berdasarkan ukuran
                  terbesar antara lebar dan tinggi. Harga akhir dapat
                  disesuaikan oleh artist setelah memeriksa bentuk,
                  proporsi, tingkat detail, dan kesulitan desain.
                </p>

                <div className="travel-estimate">
                  <h3>Transfer awal</h3>

                  <p>
                    <span>DP tattoo</span>
                    <strong>{formatRupiah(DP_AMOUNT)}</strong>
                  </p>

                  <p>
                    <span>Ongkos perjalanan sekali jalan</span>
                    <strong>
                      {formatRupiah(travelEstimate?.travel_fee)}
                    </strong>
                  </p>

                  <p className="travel-total">
                    <span>TOTAL TRANSFER AWAL</span>
                    <strong>{formatRupiah(initialTransfer)}</strong>
                  </p>
                </div>

                <p className="hint">
                  Ongkos perjalanan dibayar saat booking dan tidak
                  ditagihkan kembali saat pengerjaan. Sisa pembayaran
                  tattoo dibayar setelah harga akhir dikonfirmasi artist.
                </p>

                <div className="appointment">
                  <p className="eyebrow">TRANSFER BANK</p>
                  <h3>BANK BCA</h3>

                  <p><b>Nomor rekening</b></p>
                  <h2 style={{ letterSpacing: 2 }}>
                    {BCA_ACCOUNT_NUMBER}
                  </h2>

                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      copyText(BCA_ACCOUNT_NUMBER, "Nomor rekening berhasil disalin.")
                    }
                  >
                    SALIN NOMOR REKENING
                  </button>

                  <p style={{ marginTop: 18 }}>
                    <b>Atas nama:</b>
                    <br />
                    {BCA_ACCOUNT_NAME}
                  </p>
                </div>

                <div className="appointment">
                  <b>Ketentuan DP dan pembatalan</b>
                  <ul>
                    <li>DP sebesar Rp50.000 dibayarkan untuk mengamankan jadwal appointment.</li>
                    <li>Jika customer tidak dapat dihubungi selama 2 jam setelah waktu janji pada hari appointment, DP dianggap hangus.</li>
                    <li>Ongkos perjalanan tetap dikembalikan apabila appointment batal karena kondisi tersebut.</li>
                    <li>DP dan ongkos perjalanan merupakan dua komponen pembayaran yang berbeda.</li>
                  </ul>
                </div>

                <Field label="Upload bukti transfer">
                  <input
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleProofFile}
                  />
                  <small>
                    JPG, PNG, WEBP, atau PDF · Maksimal 5 MB.
                  </small>
                </Field>

                {proof && (
                  <p className="hint">File dipilih: {proof.name}</p>
                )}

                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.privacy_consent}
                    onChange={(e) =>
                      update("privacy_consent", e.target.checked)
                    }
                  />
                  Saya setuju data yang saya berikan digunakan untuk
                  mengelola appointment INKFORM. Saya memahami booking
                  menunggu verifikasi pembayaran dan persetujuan admin.
                </label>

                <div className="appointment">
                  <b>Ringkasan customer</b>
                  <p>Nama: {form.full_name}</p>
                  <p>Umur: {form.age} tahun</p>
                  <p>Jenis kelamin: {form.gender}</p>
                  <p>WhatsApp: {form.whatsapp}</p>
                  <p>Lokasi: {form.location_address || "Titik lokasi pada peta"}</p>
                  <p>Jenis lokasi: {form.location_type || "-"}</p>
                  <p>Desain: {form.tattoo_description || "-"}</p>
                  <p>Lokasi tubuh: {form.body_location}</p>
                  <p>Jadwal: {form.preferred_date || "-"} · {form.preferred_time || "-"}</p>
                  <p>
                    <b>Total transfer awal: {formatRupiah(initialTransfer)}</b>
                  </p>
                </div>
              </>
            )}

            {/* BUTTONS */}
            <div
              style={{
                display: "flex",
                gap: 10,
                marginTop: 28,
              }}
            >
              {step > 1 && (
                <button
                  type="button"
                  className="outline"
                  style={{ flex: 1 }}
                  onClick={previousStep}
                  disabled={busy}
                >
                  ← KEMBALI
                </button>
              )}

              {step < 5 ? (
                <button
                  type="button"
                  className="submit"
                  style={{ flex: 2 }}
                  onClick={nextStep}
                  disabled={busy || (step === 2 && travelBusy)}
                >
                  LANJUTKAN →
                </button>
              ) : (
                <button
                  type="submit"
                  className="submit"
                  style={{ flex: 2 }}
                  disabled={busy || travelBusy}
                >
                  {busy ? "MENGIRIM APPOINTMENT..." : "KIRIM APPOINTMENT ↗"}
                </button>
              )}
            </div>

            {message && (
              <p className="message" role="status">
                {message}
              </p>
            )}
          </form>
        </>
      )}

      {/* ======================================
          BOOKING SUCCESS
      ====================================== */}

      {page === "success" && successBooking && (
        <section className="panel narrow">
          <p className="eyebrow">INKFORM APPOINTMENT</p>
          <h2>BOOKING BERHASIL!</h2>

          <p>
            Terima kasih, {successBooking.fullName}. Appointment kamu
            sudah berhasil dikirim dan sedang menunggu verifikasi admin.
          </p>

          <div className="travel-estimate">
            <p>
              <span>Transfer awal</span>
              <strong>{formatRupiah(successBooking.transfer)}</strong>
            </p>
            <p>
              <span>Status pembayaran</span>
              <strong>Menunggu verifikasi</strong>
            </p>
            <p>
              <span>Status appointment</span>
              <strong>Menunggu persetujuan</strong>
            </p>
          </div>

          <div className="appointment">
            <h3>Persiapan sebelum appointment</h3>
            <ol>
              <li>Pastikan area tattoo dalam kondisi bersih.</li>
              <li>Siapkan tempat kerja yang bersih, nyaman, dan memiliki pencahayaan cukup.</li>
              <li>Sediakan stop kontak yang mudah dijangkau.</li>
              <li>Gunakan pakaian yang memudahkan akses ke area tattoo.</li>
              <li>Makan terlebih dahulu dan pastikan kondisi tubuh fit.</li>
              <li>Hindari alkohol sebelum sesi tattoo.</li>
              <li>Usahakan area kerja tidak terlalu ramai.</li>
            </ol>
          </div>

          <p className="hint">
            Kamu bisa membuka menu RIWAYAT untuk memeriksa status booking
            menggunakan nama lengkap dan nomor WhatsApp.
          </p>

          <button
            className="submit"
            onClick={() => {
              setPage("check");
              setLookupName(successBooking.fullName);
              setLookupWhatsapp(successBooking.whatsapp);
              setMessage("");
            }}
          >
            CEK RIWAYAT BOOKING
          </button>

          <button
            className="outline"
            style={{ width: "100%", marginTop: 10 }}
            onClick={() => {
              setPage("booking");
              setStep(1);
              setForm(initialForm);
              setProof(null);
              setDesignFile(null);
              setExtraDesignFile(null);
              setTattooWidth("");
              setTattooHeight("");
              setTattooCount("1");
              setMapPosition(null);
              setAddressSearch("");
              setTravelEstimate(null);
              setSuccessBooking(null);
              setMessage("");
            }}
          >
            KEMBALI KE BERANDA
          </button>
        </section>
      )}

      {/* ======================================
          CUSTOMER HISTORY
      ====================================== */}

      {page === "check" && (
        <section className="panel narrow">
          <p className="eyebrow">TRACK YOUR BOOKING</p>
          <h2>RIWAYAT BOOKING</h2>

          <p className="hint">
            Masukkan nama lengkap dan nomor WhatsApp yang digunakan
            saat melakukan booking.
          </p>

          <form onSubmit={checkAppointment} className="form">
            <Field label="Nama lengkap">
              <input
                required
                value={lookupName}
                onChange={(e) => setLookupName(e.target.value)}
                placeholder="Nama sesuai saat booking"
              />
            </Field>

            <Field label="Nomor WhatsApp">
              <input
                required
                type="tel"
                value={lookupWhatsapp}
                onChange={(e) => setLookupWhatsapp(e.target.value)}
                placeholder="Nomor WhatsApp saat booking"
              />
            </Field>

            <button className="submit" disabled={lookupBusy}>
              {lookupBusy ? "MENCARI..." : "CARI BOOKING ↗"}
            </button>
          </form>

          {message && <p className="message">{message}</p>}

          {lookupResults.length > 0 && (
            <div className="appointments">
              <h3>Ditemukan {lookupResults.length} booking</h3>

              {lookupResults.map((item, index) => (
                <article className="appointment" key={item.booking_code || index}>
                  <p className="eyebrow">
                    BOOKING {index + 1}
                  </p>

                  <h3>{item.booking_code}</h3>

                  <p>
                    <b>Nama:</b> {item.full_name}
                  </p>

                  <p>
                    <b>Tanggal:</b> {item.preferred_date || "-"}
                  </p>

                  <p>
                    <b>Jam:</b> {item.preferred_time || "-"}
                  </p>

                  <p>
                    <b>Status appointment:</b> {item.status || "pending"}
                  </p>

                  <p>
                    <b>Status pembayaran:</b>{" "}
                    {item.payment_status === "verified"
                      ? "DP terverifikasi"
                      : item.payment_status === "rejected"
                      ? "Pembayaran ditolak"
                      : "Menunggu verifikasi"}
                  </p>

                  <button
                    className="outline"
                    style={{ width: "100%" }}
                    onClick={() => setSelectedHistory(item)}
                  >
                    LIHAT DETAIL BOOKING
                  </button>
                </article>
              ))}
            </div>
          )}

          {selectedHistory && (
            <article className="appointment">
              <div className="adminhead">
                <h3>DETAIL BOOKING</h3>
                <button
                  className="outline"
                  onClick={() => setSelectedHistory(null)}
                >
                  TUTUP
                </button>
              </div>

              <p><b>Kode:</b> {selectedHistory.booking_code}</p>
              <p><b>Nama:</b> {selectedHistory.full_name}</p>
              <p><b>Umur:</b> {selectedHistory.age} tahun</p>
              <p><b>Jenis kelamin:</b> {selectedHistory.gender || "-"}</p>
              <p><b>WhatsApp:</b> {selectedHistory.whatsapp}</p>
              <p><b>Alamat:</b> {selectedHistory.address || "-"}</p>
              <p><b>Jenis lokasi:</b> {selectedHistory.location_type || "-"}</p>
              <p><b>Lokasi peta:</b> {selectedHistory.location_address || "-"}</p>
              <p><b>Patokan:</b> {selectedHistory.location_landmark || "-"}</p>
              <p><b>Desain:</b> {selectedHistory.tattoo_description || "-"}</p>
              <p>
                <b>Ukuran:</b>{" "}
                {selectedHistory.tattoo_width_cm} × {selectedHistory.tattoo_height_cm} cm
              </p>
              <p><b>Lokasi tubuh:</b> {selectedHistory.body_location || "-"}</p>
              <p><b>Sisi tubuh:</b> {selectedHistory.body_side || "-"}</p>
              <p><b>Jumlah tattoo:</b> {selectedHistory.tattoo_count || 1}</p>
              <p><b>Referensi tambahan:</b> {selectedHistory.additional_reference || "-"}</p>
              <p>
                <b>Jadwal:</b>{" "}
                {selectedHistory.preferred_date || "-"} · {selectedHistory.preferred_time || "-"}
              </p>

              <div className="travel-estimate">
                <p>
                  <span>Harga tattoo</span>
                  <strong>{formatRupiah(selectedHistory.tattoo_estimated_price)}</strong>
                </p>
                <p>
                  <span>Diskon promo</span>
                  <strong>{formatRupiah(selectedHistory.tattoo_promo_discount)}</strong>
                </p>
                <p>
                  <span>Harga akhir tersimpan</span>
                  <strong>{formatRupiah(selectedHistory.tattoo_final_price)}</strong>
                </p>
                <p>
                  <span>DP</span>
                  <strong>{formatRupiah(DP_AMOUNT)}</strong>
                </p>
                <p>
                  <span>Ongkos perjalanan</span>
                  <strong>{formatRupiah(selectedHistory.travel_fee)}</strong>
                </p>
              </div>

              <p>
                <b>Status pembayaran:</b>{" "}
                {selectedHistory.payment_status === "verified"
                  ? "DP terverifikasi"
                  : selectedHistory.payment_status === "rejected"
                  ? "Pembayaran ditolak"
                  : "Menunggu verifikasi"}
              </p>

              <p>
                <b>Status appointment:</b>{" "}
                {selectedHistory.status || "pending"}
              </p>

              <p className="hint">
                Informasi kesehatan dan bukti pembayaran tidak ditampilkan
                di halaman publik.
              </p>
            </article>
          )}
        </section>
      )}

      {/* ======================================
          ADMIN LOGIN
      ====================================== */}

      {page === "login" && (
        <section className="panel narrow">
          <p className="eyebrow">PRIVATE ACCESS</p>
          <h2>ADMIN LOGIN</h2>

          <form onSubmit={signIn} className="form">
            <Field label="Email">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>

            <Field label="Password">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>

            <button className="submit">LOGIN</button>

            {message && <p className="message">{message}</p>}
          </form>
        </section>
      )}

      {/* ======================================
          ADMIN DASHBOARD
      ====================================== */}

      {page === "admin" && (
        <section className="panel">
          <div className="adminhead">
            <div>
              <p className="eyebrow">PRIVATE ACCESS</p>
              <h2>APPOINTMENTS</h2>
            </div>

            {session && (
              <button className="outline" onClick={signOut}>
                LOG OUT
              </button>
            )}
          </div>

          {!session ? (
            <p>Silakan login melalui menu Admin.</p>
          ) : (
            <>
              <button
                className="outline refresh"
                onClick={loadAppointments}
              >
                REFRESH DATA ↻
              </button>

              {message && <p className="message">{message}</p>}

              {rows.length === 0 ? (
                <p className="hint">Belum ada appointment.</p>
              ) : (
                <div className="appointments">
                  {rows.map((row) => {
                    const currentFinalPrice =
                      row.tattoo_final_price ??
                      Math.max(
                        0,
                        Number(row.tattoo_estimated_price || 0) -
                          Number(row.tattoo_promo_discount || 0)
                      );

                    const currentRemaining = Math.max(
                      0,
                      Number(currentFinalPrice) - DP_AMOUNT
                    );

                    return (
                      <article className="appointment" key={row.id}>
                        <div className="adminhead">
                          <div>
                            <span className="status">{row.status}</span>
                            <h3>{row.full_name}</h3>
                            <small>
                              {new Date(row.created_at).toLocaleString("id-ID")}
                            </small>
                          </div>
                          <strong>{row.age} tahun</strong>
                        </div>

                        <p><b>Kode booking:</b> {row.booking_code}</p>
                        <p><b>Jenis kelamin:</b> {row.gender || "-"}</p>
                        <p><b>WhatsApp:</b> {row.whatsapp}</p>
                        <p><b>Alamat:</b> {row.address || "-"}</p>
                        <p><b>Jenis lokasi:</b> {row.location_type || "-"}</p>
                        <p><b>Patokan:</b> {row.location_landmark || "-"}</p>
                        <p><b>Kontak lokasi:</b> {row.location_contact || "-"}</p>
                        <p><b>Lokasi peta:</b> {row.location_address || "-"}</p>

                        {row.location_lat != null && row.location_lng != null && (
                          <p>
                            <a
                              href={`https://www.google.com/maps?q=${row.location_lat},${row.location_lng}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              BUKA LOKASI DI GOOGLE MAPS ↗
                            </a>
                          </p>
                        )}

                        <p>
                          <b>Jarak sekali jalan:</b>{" "}
                          {row.route_distance_km ?? "-"} km
                        </p>

                        <div className="fee-edit">
                          <label>
                            <b>Ongkos perjalanan (Rp):</b>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={feeEdits[row.id] ?? row.travel_fee ?? ""}
                              onChange={(e) =>
                                setFeeEdits((prev) => ({
                                  ...prev,
                                  [row.id]: e.target.value,
                                }))
                              }
                            />
                          </label>

                          <button
                            className="outline"
                            onClick={() => saveTravelFee(row.id, row.travel_fee)}
                          >
                            SIMPAN ONGKOS
                          </button>
                        </div>

                        <div className="travel-estimate">
                          <p>
                            <span>DP tattoo</span>
                            <strong>{formatRupiah(DP_AMOUNT)}</strong>
                          </p>
                          <p>
                            <span>Ongkos perjalanan</span>
                            <strong>{formatRupiah(row.travel_fee)}</strong>
                          </p>
                          <p className="travel-total">
                            <span>Total transfer awal</span>
                            <strong>
                              {formatRupiah(
                                DP_AMOUNT + Number(row.travel_fee || 0)
                              )}
                            </strong>
                          </p>
                        </div>

                        <p><b>Deskripsi:</b> {row.tattoo_description || "-"}</p>
                        <p>
                          <b>Ukuran:</b>{" "}
                          {row.tattoo_width_cm != null
                            ? `${row.tattoo_width_cm} × ${row.tattoo_height_cm} cm`
                            : row.tattoo_size || "-"}
                        </p>
                        <p><b>Lokasi tubuh:</b> {row.body_location || "-"}</p>
                        <p><b>Sisi tubuh:</b> {row.body_side || "-"}</p>
                        <p><b>Jumlah tattoo:</b> {row.tattoo_count || 1}</p>
                        <p><b>Catatan:</b> {row.additional_reference || "-"}</p>

                        <p>
                          <b>Harga awal:</b>{" "}
                          {formatRupiah(row.tattoo_estimated_price)}
                        </p>
                        <p><b>Promo:</b> {row.tattoo_promo_label || "-"}</p>
                        <p>
                          <b>Diskon:</b>{" "}
                          {formatRupiah(row.tattoo_promo_discount)}
                        </p>

                        <div className="fee-edit">
                          <label>
                            <b>Harga akhir tattoo (Rp):</b>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={
                                finalPriceEdits[row.id] ?? currentFinalPrice
                              }
                              onChange={(e) =>
                                setFinalPriceEdits((prev) => ({
                                  ...prev,
                                  [row.id]: e.target.value,
                                }))
                              }
                            />
                          </label>

                          <button
                            className="outline"
                            onClick={() =>
                              saveFinalPrice(row.id, currentFinalPrice)
                            }
                          >
                            SIMPAN HARGA AKHIR
                          </button>
                        </div>

                        <div className="travel-estimate">
                          <p>
                            <span>Harga akhir tattoo</span>
                            <strong>{formatRupiah(currentFinalPrice)}</strong>
                          </p>
                          <p>
                            <span>DP</span>
                            <strong>{formatRupiah(DP_AMOUNT)}</strong>
                          </p>
                          <p className="travel-total">
                            <span>Sisa saat pengerjaan</span>
                            <strong>{formatRupiah(currentRemaining)}</strong>
                          </p>
                        </div>

                        <p>
                          <b>Jadwal:</b>{" "}
                          {row.preferred_date || "-"} · {row.preferred_time || "-"}
                        </p>

                        {/* GOOGLE CALENDAR REMINDER */}
                        <button
                          type="button"
                          className="outline"
                          style={{ width: "100%", marginTop: 10 }}
                          onClick={() => addGoogleCalendarReminder(row)}
                          disabled={!row.preferred_date || !row.preferred_time}
                        >
                          + TAMBAHKAN REMINDER GOOGLE CALENDAR
                        </button>

                        <div className="appointment">
                          <b>Verifikasi pembayaran DP</b>
                          <p>
                            Status:{" "}
                            {row.payment_status === "verified"
                              ? "Terverifikasi"
                              : row.payment_status === "rejected"
                              ? "Ditolak"
                              : "Menunggu verifikasi"}
                          </p>

                          <div className="actions">
                            <button
                              onClick={() =>
                                changePaymentStatus(row.id, "verified")
                              }
                            >
                              DP DITERIMA
                            </button>

                            <button
                              className="reject"
                              onClick={() =>
                                changePaymentStatus(row.id, "rejected")
                              }
                            >
                              TOLAK PEMBAYARAN
                            </button>

                            <button
                              className="outline"
                              onClick={() =>
                                changePaymentStatus(row.id, "pending_verification")
                              }
                            >
                              RESET STATUS
                            </button>
                          </div>
                        </div>

                        <div className="appointment">
                          <b>Informasi kesehatan customer</b>
                          <p>
                            <b>Alergi:</b> {row.allergy_answer || "-"}{" "}
                            {row.allergy_details || ""}
                          </p>
                          <p>
                            <b>Riwayat penyakit:</b> {row.medical_answer || "-"}{" "}
                            {row.medical_details || ""}
                          </p>
                          <p>
                            <b>Kondisi kulit:</b> {row.skin_answer || "-"}{" "}
                            {row.skin_details || ""}
                          </p>
                          <p>
                            <b>Obat:</b> {row.medication_answer || "-"}{" "}
                            {row.medication_details || ""}
                          </p>
                          <p><b>Hamil/menyusui:</b> {row.pregnancy_status || "-"}</p>
                          <p>
                            <b>Reaksi tattoo sebelumnya:</b>{" "}
                            {row.previous_tattoo_reaction || "-"}
                          </p>
                        </div>

                        <div className="actions">
                          <button
                            className="outline"
                            onClick={() =>
                              openStorageFile("tattoo-designs", row.tattoo_design_path)
                            }
                          >
                            LIHAT DESAIN ↗
                          </button>

                          {row.extra_design_path && (
                            <button
                              className="outline"
                              onClick={() =>
                                openStorageFile("tattoo-designs", row.extra_design_path)
                              }
                            >
                              LIHAT REFERENSI TAMBAHAN ↗
                            </button>
                          )}

                          <button
                            className="outline"
                            onClick={() =>
                              openStorageFile("payment-proofs", row.payment_proof_path)
                            }
                          >
                            LIHAT BUKTI TRANSFER ↗
                          </button>
                        </div>

                        <div className="actions">
                          <button
                            onClick={() => changeStatus(row.id, "approved")}
                          >
                            APPROVE
                          </button>

                          <button
                            className="reject"
                            onClick={() => changeStatus(row.id, "rejected")}
                          >
                            REJECT
                          </button>

                          <button
                            className="outline"
                            onClick={() => changeStatus(row.id, "completed")}
                          >
                            SELESAI
                          </button>
                        </div>

                        {/* HAPUS APPOINTMENT */}
                        <button
                          type="button"
                          className="reject"
                          style={{
                            width: "100%",
                            marginTop: 12,
                            background: "#7f1d1d",
                          }}
                          onClick={() => deleteAppointment(row)}
                          disabled={busy}
                        >
                          {busy ? "MEMPROSES..." : "HAPUS APPOINTMENT"}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      )}

      <footer className="site-footer">
        <div className="footer-brand">CRUXONITY <b>INK</b></div>
        <p>TURN YOUR STORY INTO A MASTERPIECE.</p>
        <div className="social-links">
          <a href="https://www.instagram.com/cruxonity_ink/" target="_blank" rel="noreferrer">INSTAGRAM</a>
          <a href="https://www.threads.net/@cruxonity_ink" target="_blank" rel="noreferrer">THREADS</a>
          <a href="https://www.tiktok.com/@CruxonityInk" target="_blank" rel="noreferrer">TIKTOK</a>
          <a href="https://wa.me/62895329536569" target="_blank" rel="noreferrer">WHATSAPP</a>
        </div>
        <small>© {new Date().getFullYear()} CRUXONITY INK · APPOINTMENT SYSTEM</small>
      </footer>
    </main>
  );
}

export default App;
