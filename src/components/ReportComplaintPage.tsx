import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  LocateFixed,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import {
  COMPLAINT_CATEGORIES,
  type AppView,
  type Complaint,
  type ComplaintCategory,
  type DuplicateCandidate,
} from '../types';

interface ReportComplaintPageProps {
  token: string;
  onNavigate: (view: AppView) => void;
  onTrackCreated: (complaintCode: string) => void;
}

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function ReportComplaintPage({
  token,
  onNavigate,
  onTrackCreated,
}: ReportComplaintPageProps) {
  const [poleNumber, setPoleNumber] = useState('');
  const [streetlightName, setStreetlightName] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const [category, setCategory] = useState<ComplaintCategory>(COMPLAINT_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [complaintDatetime, setComplaintDatetime] = useState(getDefaultLocalDateTime);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [duplicates, setDuplicates] = useState<DuplicateCandidate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdComplaint, setCreatedComplaint] = useState<Complaint | null>(null);

  // Duplicate detection debounce when user enters a pole number
  useEffect(() => {
    const trimmed = poleNumber.trim();
    if (trimmed.length < 2) {
      setDuplicates([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .checkDuplicatePole(token, trimmed)
        .then((res) => setDuplicates(res.duplicates))
        .catch(() => setDuplicates([]));
    }, 350);
    return () => clearTimeout(timer);
  }, [poleNumber, token]);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  function handleDetectLocation() {
    setError(null);
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by your browser. Please enter location manually.');
      return;
    }
    setGpsLoading(true);
    setGpsStatus('Requesting GPS permission…');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setLatitude(lat);
        setLongitude(lng);
        setGpsStatus(`GPS locked: ${lat}, ${lng} (±${Math.round(pos.coords.accuracy)}m)`);
        if (!location.trim()) {
          setLocation(`Near GPS coordinates ${lat}, ${lng}`);
        }
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus(
            'Location permission denied. You can enter the street location and coordinates manually.'
          );
        } else {
          setGpsStatus(
            'Unable to detect current GPS position. Please enter the location manually.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Please select a JPG, PNG, or WebP image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Uploaded image must be smaller than 5 MB.');
      return;
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function handleRemoveImage() {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!poleNumber.trim()) {
      setError('Streetlight Pole Number is required.');
      return;
    }
    if (location.trim().length < 3) {
      setError('Streetlight Location must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the problem in at least 10 characters.');
      return;
    }

    const formData = new FormData();
    formData.append('poleNumber', poleNumber.trim());
    if (streetlightName.trim()) {
      formData.append('streetlightName', streetlightName.trim());
    }
    formData.append('location', location.trim());
    if (latitude.trim() !== '') formData.append('latitude', latitude.trim());
    if (longitude.trim() !== '') formData.append('longitude', longitude.trim());
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append(
      'complaintDatetime',
      complaintDatetime ? new Date(complaintDatetime).toISOString() : new Date().toISOString()
    );
    if (imageFile) {
      formData.append('image', imageFile);
    }

    try {
      setSubmitting(true);
      const res = await api.createComplaint(token, formData);
      setCreatedComplaint(res.complaint);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register complaint.');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setCreatedComplaint(null);
    setPoleNumber('');
    setStreetlightName('');
    setLocation('');
    setLatitude('');
    setLongitude('');
    setGpsStatus(null);
    setCategory(COMPLAINT_CATEGORIES[0]);
    setDescription('');
    setComplaintDatetime(getDefaultLocalDateTime());
    handleRemoveImage();
    setDuplicates([]);
    setError(null);
  }

  if (createdComplaint) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-navy-950">
            Complaint Registered Successfully
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your streetlight fault report has been saved and queued for administrator
            inspection.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-medium text-slate-500">Generated Complaint ID</p>
            <p className="mt-1 font-mono text-2xl font-bold text-navy-900">
              {createdComplaint.complaintCode}
            </p>
            <p className="mt-2 text-xs text-slate-600">
              Pole {createdComplaint.poleNumber} · {createdComplaint.category} · Status:{' '}
              <span className="font-semibold text-red-600">{createdComplaint.status}</span>
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onTrackCreated(createdComplaint.complaintCode)}
              className="rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Track This Complaint
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-complaints')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              View My Complaints
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-navy-950 hover:bg-amber-300"
            >
              Report Another Fault
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950 sm:text-3xl">
            Register Streetlight Complaint
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Provide pole identification, GPS coordinates, and optional photo evidence.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-slate-500">Complaint ID</p>
          <p className="font-mono text-xs font-semibold text-navy-800">
            Auto-generated on submit
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {duplicates.length > 0 && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-bold">
                Possible Duplicate Report Detected for Pole {poleNumber.trim()}
              </p>
              <p className="mt-1 text-xs text-amber-900">
                An active complaint already exists in the system for this streetlight pole.
                Review below before submitting a duplicate ticket:
              </p>
              <ul className="mt-2 space-y-1 text-xs">
                {duplicates.map((d) => (
                  <li key={d.complaintCode} className="font-mono">
                    {d.complaintCode} · {d.category} · {d.status} ({d.location})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pole-number"
              className="block text-sm font-medium text-slate-800"
            >
              Streetlight Pole Number <span className="text-red-600">*</span>
            </label>
            <input
              id="pole-number"
              type="text"
              required
              value={poleNumber}
              onChange={(e) => setPoleNumber(e.target.value)}
              placeholder="e.g. PL-402 or SEC4-118"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            />
          </div>

          <div>
            <label
              htmlFor="streetlight-name"
              className="block text-sm font-medium text-slate-800"
            >
              Streetlight Name <span className="text-xs text-slate-400">(optional)</span>
            </label>
            <input
              id="streetlight-name"
              type="text"
              value={streetlightName}
              onChange={(e) => setStreetlightName(e.target.value)}
              placeholder="e.g. Oak Avenue Corner Lamp"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            />
          </div>
        </div>

        {/* Location & GPS Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-navy-950">
                Streetlight &amp; GPS Location
              </h2>
              <p className="text-xs text-slate-600">
                Use GPS auto-detection or type the street address and coordinates manually.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={gpsLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-navy-950 transition-colors hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              {gpsLoading ? 'Detecting Location…' : 'Detect My Current Location'}
            </button>
          </div>

          {gpsStatus && (
            <p className="mt-3 font-mono text-xs font-medium text-navy-800">
              {gpsStatus}
            </p>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="street-location"
                className="block text-sm font-medium text-slate-800"
              >
                Streetlight Location / Landmark <span className="text-red-600">*</span>
              </label>
              <input
                id="street-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Opposite Central Library, 5th Main Road"
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="gps-lat"
                className="block text-xs font-medium text-slate-700"
              >
                Latitude (optional / auto-filled)
              </label>
              <input
                id="gps-lat"
                type="number"
                step="any"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="e.g. 37.774929"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="gps-lng"
                className="block text-xs font-medium text-slate-700"
              >
                Longitude (optional / auto-filled)
              </label>
              <input
                id="gps-lng"
                type="number"
                step="any"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="e.g. -122.419416"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="complaint-category"
              className="block text-sm font-medium text-slate-800"
            >
              Complaint Category <span className="text-red-600">*</span>
            </label>
            <select
              id="complaint-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="complaint-datetime"
              className="block text-sm font-medium text-slate-800"
            >
              Complaint Date and Time <span className="text-red-600">*</span>
            </label>
            <input
              id="complaint-datetime"
              type="datetime-local"
              required
              value={complaintDatetime}
              onChange={(e) => setComplaintDatetime(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm tabular-nums focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="problem-description"
            className="block text-sm font-medium text-slate-800"
          >
            Problem Description <span className="text-red-600">*</span>
          </label>
          <textarea
            id="problem-description"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what is happening (e.g., lamp stays completely off after dusk, exposed wiring at base panel, pole leaning)..."
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
          />
        </div>

        {/* Image Upload */}
        <div>
          <label className="block text-sm font-medium text-slate-800">
            Upload Streetlight Image{' '}
            <span className="text-xs text-slate-400">(JPG, PNG, or WebP, max 5 MB)</span>
          </label>
          {!imagePreview ? (
            <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-navy-700 hover:bg-slate-100">
              <Camera className="h-8 w-8 text-navy-700" aria-hidden="true" />
              <span className="mt-2 text-sm font-semibold text-navy-900">
                Choose a photograph of the faulty streetlight
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Helps municipal crews identify fixture type and severity faster
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <img
                src={imagePreview}
                alt="Selected streetlight fault preview"
                referrerPolicy="no-referrer"
                className="max-h-64 w-full object-contain"
              />
              <div className="flex items-center justify-between bg-white px-4 py-2.5 text-xs">
                <span className="truncate font-mono text-slate-700">
                  {imageFile?.name}
                </span>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="inline-flex items-center gap-1 font-semibold text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => onNavigate('user-home')}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            {submitting ? 'Submitting Complaint…' : 'Submit Streetlight Complaint'}
          </button>
        </div>
      </form>
    </div>
  );
}
