// Both names are accepted; the canonical name wins if both are configured.
export function googleMapsKey(env=process.env){
 return [env.GOOGLE_MAPS_API_KEY,env.GOOGLE_MAPS_API_KEY_VARIABLE].find(v=>typeof v==='string'&&v.trim())?.trim()||null;
}
