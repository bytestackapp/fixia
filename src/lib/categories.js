import { House, Car, Motorbike, Trees, Zap, Sparkles, GraduationCap, HeartPulse, Laptop, HardHat, SprayCan, PawPrint, PartyPopper } from 'lucide-react';

// The single list of service categories used by Browse, Search, listings and admin.
export const CATEGORIES = [
  { key: 'home', label: 'Home repair', subs: ['Plumbing', 'Aircon Service', 'Electrical', 'Appliance', 'Locksmith', 'Painting', 'Carpentry', 'Waterproofing', 'Door & Window', 'Gas & LPG', 'Deep Cleaning', 'Pest Control'] },
  { key: 'auto', label: 'Car', subs: ['General Car Repair', 'Car Aircon', 'Auto Electrical', 'Wheels & Tires', 'Custom Installation', 'Car Diagnostics', 'Car Locksmith', 'Car PMS & Oil Change', 'Car Battery Services', 'Car Wash & Detailing', 'Car Towing', 'Car Window Tint'] },
  { key: 'motor', label: 'Motorcycle', subs: ['General Motor Repair', 'Motor Electrical', 'Wheels & Tires', 'Custom Installation', 'Motor Diagnostics', 'Motor Locksmith', 'Motor PMS & Oil Change', 'Motor Battery Services', 'Motor Wash & Detailing', 'Motor Towing'] },
  { key: 'garden', label: 'Garden & lawn', subs: ['Lawn Mowing', 'Tree Trimming', 'Landscaping', 'Pest Control', 'Irrigation', 'Garden Design'] },
  { key: 'elec', label: 'Electrical', subs: ['Wiring & Rewiring', 'Solar Installation', 'EV Charger Installation', 'Access Control System', 'Lighting', 'CCTV Installation', 'Generator Service', 'Electrical Inspection'] },
  { key: 'beauty', label: 'Beauty & wellness', subs: ['Haircut & Styling', 'Nails Artist', 'Eyelash Services', 'Facial & Skincare', 'Massage Serices', 'Home Spa Services', 'Personal Training', 'Makeup Artist', 'Waxing Services'] },
  { key: 'edu', label: 'Education & tutoring', subs: ['Academic Tutoring', 'Vocational Training', 'Language Lessons', 'Music Lessons', 'Dance Lessons', 'Online Tutoring', 'Exam Review', 'Computer Lessons', 'Software Training', 'Driving Lessons', 'Arts & Crafts', 'Homework Assistance', 'Special Education Support'] },
  { key: 'health', label: 'Health & care', subs: ['Home Nursing', 'Home Laboratory', 'Elder Care', 'Baby Care', 'Gereral Care', 'Medicine Delivery', 'Dental Home Visit', 'Physical Theraphy', 'Occupational Therapy', 'Speech Therapy', 'Medical Equipment Rental'] },
  { key: 'tech', label: 'Tech & IT', subs: ['Laptop Repair', 'Desktop Repair', 'Gaming Console Repair', 'Network Setup', 'Printer Repair', 'Phone Repair', 'Data Recovery', 'Smart Home Installation', 'Software Installation', 'Technical Assistance'] },
  { key: 'build', label: 'Construction', subs: ['General Contructing', 'Engineering and Architecture', 'Masonry Works', 'Plumbing Works', 'Roofing & Gutter Works', 'Steel & Welding Works', 'Aluminum & Glass Works', 'HVAC Works', 'Inspection and Management'] },
  { key: 'clean', label: 'Cleaning', subs: ['Post-Construction Cleaning', 'House Cleaning', 'Office Cleaning', 'Window Cleaning', 'Water Tank Cleaning', 'Upholstery Cleaning', 'Carpet Cleaning', 'Laundry', 'Junk Removal', 'Disinfection Services'] },
  { key: 'pet', label: 'Pet services', subs: ['Pet Grooming', 'Pet Daycare', 'Pet Training', 'Pet Transportation', 'Veterinary Home Visit', 'Pet Boarding', 'Vaccination'] },
  { key: 'event', label: 'Events', subs: ['Event Planning', 'Event Artist', 'Photography', 'Videography', 'DJ / Live Band', 'Lights & Sounds', 'Photo Booth', 'Mobile Bar', 'Catering Services', 'Event Host / MC', 'Tent & Tables Rental'] },
  { key: 'moving', label: 'Moving & delivery', subs: ['House Moving', 'Office Relocation', 'Furniture Delivery', 'Appliance Delivery', 'Cargo / Trucking Services', 'Manpower Assistance'] },
  { key: 'lifestyle', label: 'Personal & lifestyle', subs: ['Personal Shopping', 'Errand Services', 'Private Chef', 'Personal Assistant'] },
  { key: 'prof', label: 'Professional Services', subs: ['Engineering Consultancy', 'Architectural Consultancy', 'Drawing & CAD Services', 'Project Management', 'Business Consultancy', 'Accounting / Bookkeeping'] },  
  { key: 'facility', label: 'Facility Maintenance', subs: ['Pool Maintenance', 'Building Maintenance', 'Fire Protection System Maintenance', 'Elevator / Escalator Maintenance', 'Facility Management', 'Water Treatment System Maintenance'] },    
];
export const catLabel = (key) => CATEGORIES.find((c) => c.key === key)?.label || key;
export const CAT_ICONS = { home: House, auto: Car, motor: Motorbike, garden: Trees, elec: Zap, beauty: Sparkles, edu: GraduationCap, health: HeartPulse, tech: Laptop, build: HardHat, clean: SprayCan, pet: PawPrint, event: PartyPopper };
