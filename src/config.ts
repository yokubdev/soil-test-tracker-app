const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';

const config = {
  storage: {
    key: 'soil-test-tracker',
    // Saved data from before the store moved to zustand persist; read once and migrated.
    legacy_key: 'soil-test-tracker:v1',
  },
  tiles: {
    satellite: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    roads: `${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`,
    places: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
    street: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  },
};

export default config;
