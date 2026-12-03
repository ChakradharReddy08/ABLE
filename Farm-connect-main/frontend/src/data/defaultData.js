// Default vegetable market prices
export const DEFAULT_PRICES = [
  { id: "1", vegetable_name: "Tomato", kolkata_price: 40, chennai_price: 35, delhi_price: 45, unit: "per kg", trend: "up" },
  { id: "2", vegetable_name: "Potato", kolkata_price: 25, chennai_price: 30, delhi_price: 28, unit: "per kg", trend: "stable" },
  { id: "3", vegetable_name: "Onion", kolkata_price: 35, chennai_price: 38, delhi_price: 32, unit: "per kg", trend: "up" },
  { id: "4", vegetable_name: "Cabbage", kolkata_price: 20, chennai_price: 25, delhi_price: 22, unit: "per kg", trend: "down" },
  { id: "5", vegetable_name: "Cauliflower", kolkata_price: 30, chennai_price: 35, delhi_price: 32, unit: "per kg", trend: "stable" },
  { id: "6", vegetable_name: "Carrot", kolkata_price: 45, chennai_price: 40, delhi_price: 50, unit: "per kg", trend: "up" },
  { id: "7", vegetable_name: "Brinjal", kolkata_price: 28, chennai_price: 30, delhi_price: 35, unit: "per kg", trend: "down" },
  { id: "8", vegetable_name: "Spinach", kolkata_price: 25, chennai_price: 30, delhi_price: 28, unit: "per kg", trend: "stable" },
];

// Default railway collection hubs
export const DEFAULT_STATIONS = [
  { id: "s1", name: "Howrah Junction", city: "kolkata", address: "Howrah Station, Near Platform 1, Howrah, West Bengal", railway_station: "Howrah Junction", is_active: true },
  { id: "s2", name: "Sealdah Station", city: "kolkata", address: "Sealdah Station, Near Main Gate, Kolkata, West Bengal", railway_station: "Sealdah", is_active: true },
  { id: "s3", name: "Chennai Central", city: "chennai", address: "Chennai Central Station, Park Town, Chennai, Tamil Nadu", railway_station: "Chennai Central", is_active: true },
  { id: "s4", name: "Chennai Egmore", city: "chennai", address: "Egmore Station, Gandhi Irwin Road, Chennai, Tamil Nadu", railway_station: "Chennai Egmore", is_active: true },
  { id: "s5", name: "New Delhi Railway Station", city: "delhi", address: "New Delhi Railway Station, Paharganj, New Delhi", railway_station: "New Delhi", is_active: true },
  { id: "s6", name: "Old Delhi Station", city: "delhi", address: "Old Delhi Station, Chandni Chowk, Delhi", railway_station: "Old Delhi", is_active: true },
  { id: "s7", name: "Nashik Road Station", city: "nashik", address: "Nashik Road Railway Station, Goods Shed, Nashik, Maharashtra", railway_station: "Nashik Road", is_active: true },
  { id: "s8", name: "Guntur Junction", city: "guntur", address: "Guntur Junction, Parcel Office, Guntur, Andhra Pradesh", railway_station: "Guntur Junction", is_active: true },
  { id: "s9", name: "Nagpur Junction", city: "nagpur", address: "Nagpur Junction, Goods Yard, Nagpur, Maharashtra", railway_station: "Nagpur Junction", is_active: true },
  { id: "s10", name: "Indore Junction", city: "indore", address: "Indore Junction, Parcel Office, Indore, Madhya Pradesh", railway_station: "Indore Junction", is_active: true },
  { id: "s11", name: "Bhubaneswar Station", city: "bhubaneswar", address: "Bhubaneswar Railway Station, Goods Shed, Odisha", railway_station: "Bhubaneswar", is_active: true },
  { id: "s12", name: "Bhopal Junction", city: "bhopal", address: "Bhopal Junction, Parcel Office, Bhopal, Madhya Pradesh", railway_station: "Bhopal Junction", is_active: true },
];

// Calculation utility
export const calculateNetEarnings = (vegetableName, quantityKg, destinationCity, pricesList = DEFAULT_PRICES) => {
  const priceDoc = pricesList.find(
    (p) => p.vegetable_name?.toLowerCase() === vegetableName?.toLowerCase()
  ) || DEFAULT_PRICES[0];

  const cityKey = `${destinationCity.toLowerCase()}_price`;
  const ratePerKg = priceDoc[cityKey] || priceDoc.kolkata_price || 35;
  const grossAmount = quantityKg * ratePerKg;
  const transportCost = quantityKg * 5;
  const commission = quantityKg * 1;
  const netEarnings = grossAmount - transportCost - commission;

  return {
    vegetable_name: vegetableName,
    quantity_kg: quantityKg,
    destination_city: destinationCity,
    rate_per_kg: ratePerKg,
    gross_amount: grossAmount,
    transport_cost: transportCost,
    commission: commission,
    net_earnings: netEarnings
  };
};
