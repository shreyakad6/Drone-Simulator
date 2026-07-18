import requests
import json
import os

# Bounding box for a section of Pune (Shivajinagar / Deccan Gymkhana area)
# Roughly 1.5km x 1.5km
# Format: south, west, north, east
BBOX = "18.5100,73.8350,18.5250,73.8550"

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

QUERY = f"""
[out:json][timeout:25];
(
  way["building"]({BBOX});
  relation["building"]({BBOX});
  
  way["highway"]({BBOX});
  
  way["natural"="water"]({BBOX});
  way["waterway"]({BBOX});
  relation["natural"="water"]({BBOX});
  
  way["leisure"="park"]({BBOX});
  relation["leisure"="park"]({BBOX});
  
  node["natural"="tree"]({BBOX});
);
out body;
>;
out skel qt;
"""

print("Fetching data from Overpass API for Pune...")
headers = {
    'User-Agent': 'DroneSimulatorApp/1.0 (contact@dronesimulator.org; academic research project)'
}
response = requests.post(OVERPASS_URL, data={'data': QUERY}, headers=headers)
response.raise_for_status()

data = response.json()

# Save the raw data to the frontend assets folder
output_path = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 
    'frontend', 'src', 'assets', 'pune_osm_data.json'
)

os.makedirs(os.path.dirname(output_path), exist_ok=True)

with open(output_path, 'w', encoding='utf-8') as f:
    json.dump(data, f)

print(f"Successfully saved {len(data['elements'])} OSM elements to {output_path}")
