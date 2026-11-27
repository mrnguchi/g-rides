import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import type { AuthUser } from "../services/auth";
import { ApiError } from "../services/auth";
import type { OwnerVehicle } from '../services/ownerVehicles';
import {
  rentalPages,
  submitRental,
  cancelRental,
  decideRental,
  type Listing,
  type Rental,
  type RentalInput,
} from "../services/rentals";

export function useRentalData(user: AuthUser | null) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [fleet, setFleet] = useState<Listing[]>([]);
  const [ownerVehicles, setOwnerVehicles] = useState<OwnerVehicle[]>([]);
  const [requests, setRequests] = useState<Rental[]>([]);
  const [ownerRequests, setOwnerRequests] = useState<Rental[]>([]);
  const [loading, setLoading] = useState(false);
  const [manualRefreshAccount,setManualRefreshAccount] = useState<string>();
  const manualRefreshLock=useRef(false);
  const [error, setError] = useState("");
  const currentUser = useRef(user?.id);
  currentUser.current = user?.id;
  const inFlight = useRef<Promise<void> | null>(null);
  const version = useRef(0);
  const lastSuccess = useRef(0);
  const attempt = useRef(0);
  const [cacheAccount, setCacheAccount] = useState(user?.id);
  const freshForMs = 2 * 60 * 1000;
  const owner = !!user?.roles.some(
    (role) => role.role === "owner" && role.status === "active",
  );
  const refresh = useCallback(async (force = true) => {
    if (!user) return;
    if (inFlight.current) return inFlight.current;
    if (!force && Date.now() - lastSuccess.current < freshForMs) return;
    const userId = user.id;
    const requestVersion = version.current;
    const requestAttempt = ++attempt.current;
    const task = (async () => {
      setLoading(true);
      try {
        const [cars, customer, inbox, vehicles, submissions] = await Promise.all([
          rentalPages<Listing>("listings"),
          rentalPages<Rental>("requests"),
          owner ? rentalPages<Rental>("owner/requests") : Promise.resolve([]),
          owner ? rentalPages<Listing>("owner/listings") : Promise.resolve([]),
          owner ? rentalPages<OwnerVehicle>('owner/vehicles') : Promise.resolve([]),
        ]);
        if (
          currentUser.current !== userId ||
          requestVersion !== version.current
        )
          return;
        setListings(cars);
        setRequests(customer);
        setOwnerRequests(inbox);
        setFleet(vehicles);
        setOwnerVehicles(submissions);
        lastSuccess.current = Date.now();
        setError("");
      } catch (e) {
        if (currentUser.current === userId && requestAttempt === attempt.current)
          setError(
            e instanceof ApiError && e.status === 404
              ? "Car listings and bookings are temporarily unavailable. Please try again."
              : "Unable to refresh cars and bookings. Check your connection and try again.",
          );
      } finally {
        if (requestAttempt === attempt.current) setLoading(false);
      }
    })();
    inFlight.current = task;
    try {
      await task;
    } finally {
      if (requestAttempt === attempt.current) inFlight.current = null;
    }
  }, [user?.id, owner]);

  useEffect(() => {
    // Never reuse a previous account's responses or in-flight request after switching accounts.
    version.current++;
    attempt.current++;
    inFlight.current = null;
    lastSuccess.current = 0;
    setListings([]); setRequests([]); setFleet([]); setOwnerRequests([]); setOwnerVehicles([]);
    setError(''); setLoading(false); setCacheAccount(user?.id);
    void refresh();
    // Read status only while visible; the backend owns expiry and payment polling.
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh(false);
    }, freshForMs);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh(false);
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [refresh]);
  const remember = (r: Rental) => {
    version.current++;
    const replace = (rows: Rental[]) => [
      r,
      ...rows.filter((item) => item.id !== r.id),
    ];
    if (r.renterId === currentUser.current) setRequests(replace);
    if (r.ownerId === currentUser.current) setOwnerRequests(replace);
    return r;
  };
  return {
    manualRefreshing: !!user && manualRefreshAccount===user.id,
    refreshManually: async () => {
      if(manualRefreshLock.current || !user)return;
      manualRefreshLock.current=true;setManualRefreshAccount(user.id);
      try {await refresh();} finally {manualRefreshLock.current=false;setManualRefreshAccount(undefined);}
    },
    listings: cacheAccount === user?.id ? listings : [],
    fleet: cacheAccount === user?.id ? fleet : [],
    ownerVehicles: cacheAccount === user?.id ? ownerVehicles : [],
    rememberOwnerVehicle: (vehicle: OwnerVehicle, accountId = user?.id) => {
      if (!accountId || currentUser.current !== accountId) return;
      version.current++;
      setOwnerVehicles(current => [vehicle, ...current.filter(item => item.id !== vehicle.id)]);
    },
    requests: cacheAccount === user?.id ? requests : [],
    ownerRequests: cacheAccount === user?.id ? ownerRequests : [],
    loading,
    error,
    refresh,
    remember,
    userId: user?.id,
    submit: async (input: RentalInput) => {
      if (!user) throw new Error("Sign in to request a car.");
      return remember(await submitRental(user.id, input));
    },
    cancel: async (id: string) => remember(await cancelRental(id)),
    decide: async (id: string, decision: "accept" | "decline") =>
      remember(await decideRental(id, decision)),
  };
}
export const RentalContext = createContext<ReturnType<
  typeof useRentalData
> | null>(null);
export function useRentals() {
  const context = useContext(RentalContext);
  if (!context) throw new Error("Rental provider is missing.");
  return context;
}
