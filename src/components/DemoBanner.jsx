import { DEMO, MAIN_URL } from '../lib/demo.js';

export default function DemoBanner() {
  if (!DEMO) return null;
  return (
    <div className="demo-bar" role="note">
      <span><b>Demo mode.</b> Everything here is sample data and is erased when you close this tab.</span>
      <a className="demo-bar__btn" href={`${MAIN_URL}/signup`}>Pre-register: free VIP for 3 months</a>
    </div>
  );
}