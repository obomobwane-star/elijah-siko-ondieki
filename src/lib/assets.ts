import heroHighlands from '../assets/images/hero_nyamira_highlands_1798650167008.jpg';
import locationMecheo from '../assets/images/location_mecheo_1798650167112.jpg';
import locationEkerubo from '../assets/images/location_ekerubo_1798650167906.jpg';
import locationEsise from '../assets/images/location_esise_1798650167922.jpg';
import communityCivicHall from '../assets/images/community_civic_hall_1798650167671.jpg';

export const EDITORIAL_ASSETS = {
  heroHighlands,
  locationMecheo,
  locationEkerubo,
  locationEsise,
  communityCivicHall,
};

export const ASSET_OPTIONS = [
  { label: 'Borabu Highlands Sunrise (Hero)', url: heroHighlands },
  { label: 'Mecheo Highland Road & Tea Farms', url: locationMecheo },
  { label: 'Ekerubo Terraced Valley', url: locationEkerubo },
  { label: 'Esise Ridge & Community', url: locationEsise },
  { label: 'Community Civic Courtyard', url: communityCivicHall },
];

export function locationFallbackImage(slug: string): string {
  if (slug === 'mecheo') return locationMecheo;
  if (slug === 'ekerubo') return locationEkerubo;
  if (slug === 'esise') return locationEsise;
  return heroHighlands;
}
