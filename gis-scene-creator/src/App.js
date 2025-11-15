import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, SVGOverlay, useMap, useMapEvents } from 'react-leaflet';
import { auth, db } from './firebase';
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc } from 'firebase/firestore';
import html2canvas from 'html2canvas';
import './App.css';
import L from 'leaflet';

// Fix for a known issue with react-leaflet and webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

function SvgElements({ elements }) {
  const map = useMap();

  return (
    <>
      {elements.map(el => {
        if (el.type === 'text') {
          const point = map.latLngToLayerPoint(el.position);
          return (
            <text
              key={el.id}
              x={point.x}
              y={point.y}
              fill={el.fill}
              textAnchor={el.textAnchor || 'start'}
              fontSize={el.fontSize || 16}
            >
              {el.content}
            </text>
          );
        } else if (el.type === 'arrow') {
          const startPoint = map.latLngToLayerPoint(el.start);
          const endPoint = map.latLngToLayerPoint(el.end);

          const angle = Math.atan2(endPoint.y - startPoint.y, endPoint.x - startPoint.x);
          const headLength = el.headSize;

          const x3 = endPoint.x - headLength * Math.cos(angle - Math.PI / 6);
          const y3 = endPoint.y - headLength * Math.sin(angle - Math.PI / 6);
          const x4 = endPoint.x - headLength * Math.cos(angle + Math.PI / 6);
          const y4 = endPoint.y - headLength * Math.sin(angle + Math.PI / 6);

          return (
            <g key={el.id}>
              <line
                x1={startPoint.x} y1={startPoint.y}
                x2={endPoint.x} y2={endPoint.y}
                stroke={el.stroke} strokeWidth={el.strokeWidth}
              />
              <polygon
                points={`${endPoint.x},${endPoint.y} ${x3},${y3} ${x4},${y4}`}
                fill={el.stroke}
              />
            </g>
          );
        } else if (el.type === 'line') {
          const startPoint = map.latLngToLayerPoint(el.start);
          const endPoint = map.latLngToLayerPoint(el.end);
          return (
            <line
              key={el.id}
              x1={startPoint.x} y1={startPoint.y}
              x2={endPoint.x} y2={endPoint.y}
              stroke={el.stroke} strokeWidth={el.strokeWidth}
            />
          );
        } else if (el.type === 'rect') {
          const point = map.latLngToLayerPoint(el.position);
          return (
            <g key={el.id}>
              <rect
                x={point.x - el.width / 2}
                y={point.y - el.height / 2}
                width={el.width}
                height={el.height}
                fill={el.fill}
              />
              <text
                x={point.x}
                y={point.y + 5}
                textAnchor="middle"
                fill="white"
                fontSize="10"
              >
                {el.label}
              </text>
            </g>
          );
        }
        return null;
      })}
    </>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [elements, setElements] = useState([]);
  const [isMeasuring, setIsMeasuring] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]);

  // --- Auth ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Error signing in with Google", error);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out", error);
    }
  };

  const addText = () => {
    const newText = {
      id: `text-${elements.length}`,
      type: 'text',
      position: [42.35, -70.9],
      content: 'Hello Leaflet',
      fill: 'black'
    };
    setElements([...elements, newText]);
  };

  const addArrow = () => {
    const newArrow = {
      id: `arrow-${elements.length}`,
      type: 'arrow',
      start: [42.35, -70.95],
      end: [42.35, -70.85],
      stroke: 'blue',
      strokeWidth: 3,
      headSize: 10
    };
    setElements([...elements, newArrow]);
  };

  const addCar = () => {
    const newCar = {
      id: `car-${elements.length}`,
      type: 'rect',
      position: [42.355, -70.9],
      width: 40,
      height: 20,
      fill: 'red',
      label: 'Car'
    };
    setElements([...elements, newCar]);
  };

  const addMotorcycle = () => {
    const newMotorcycle = {
      id: `motorcycle-${elements.length}`,
      type: 'rect',
      position: [42.355, -70.92],
      width: 30,
      height: 15,
      fill: 'orange',
      label: 'Motorcycle'
    };
    setElements([...elements, newMotorcycle]);
  };

  const addTruck = () => {
    const newTruck = {
      id: `truck-${elements.length}`,
      type: 'rect',
      position: [42.355, -70.88],
      width: 60,
      height: 30,
      fill: 'grey',
      label: 'Truck'
    };
    setElements([...elements, newTruck]);
  };

  const toggleMeasureMode = () => {
    setIsMeasuring(!isMeasuring);
    setMeasurePoints([]);
  };

  const haversineDistance = (coords1, coords2) => {
    const [lat1, lon1] = coords1;
    const [lat2, lon2] = coords2;
    const R = 6371e3; // metres
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  };

  function MapEvents() {
    useMapEvents({
      click(e) {
        if (isMeasuring) {
          const newPoint = e.latlng;
          const updatedMeasurePoints = [...measurePoints, newPoint];
          setMeasurePoints(updatedMeasurePoints);

          if (updatedMeasurePoints.length === 2) {
            const [point1, point2] = updatedMeasurePoints;
            const distance = haversineDistance([point1.lat, point1.lng], [point2.lat, point2.lng]);

            setElements(prevElements => [
              ...prevElements,
              {
                id: `measure-line-${prevElements.length}`,
                type: 'line',
                start: [point1.lat, point1.lng],
                end: [point2.lat, point2.lng],
                stroke: 'green',
                strokeWidth: 2
              },
              {
                id: `measure-text-${prevElements.length}`,
                type: 'text',
                position: [(point1.lat + point2.lat) / 2, (point1.lng + point2.lng) / 2],
                content: `${distance.toFixed(2)} meters`,
                fill: 'green',
                fontSize: 14,
                textAnchor: 'middle'
              }
            ]);

            setIsMeasuring(false);
            setMeasurePoints([]);
          }
        }
      },
    });
    return null;
  }

  const saveDraft = async () => {
    if (!user) {
      alert("Please sign in to save your draft.");
      return;
    }
    try {
      await addDoc(collection(db, "drafts"), {
        userId: user.uid,
        elements: elements,
        createdAt: new Date()
      });
      alert("Draft saved successfully!");
    } catch (error) {
      console.error("Error saving draft: ", error);
      alert("Failed to save draft.");
    }
  };

  const exportAsPng = async () => {
    const mapContainerElement = document.querySelector('.leaflet-container');
    if (!mapContainerElement) {
      alert("Map container not found.");
      return;
    }

    try {
      const canvas = await html2canvas(mapContainerElement, {
        useCORS: true, // Important for loading external images (like map tiles)
        allowTaint: true, // Allow images from other origins
      });

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'scene-diagram.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      alert("Image exported successfully!");
    } catch (error) {
      console.error("Error exporting image: ", error);
      alert("Failed to export image.");
    }
  };

  return (
    <div className="map-container-wrapper">
      <div className="toolbar">
        <button onClick={addText}>Add Text</button>
        <button onClick={addArrow}>Add Arrow</button>
        <button onClick={toggleMeasureMode}>
          {isMeasuring ? 'Cancel Measure' : 'Measure'}
        </button>
        <button onClick={addCar}>Add Car</button>
        <button onClick={addMotorcycle}>Add Motorcycle</button>
        <button onClick={addTruck}>Add Truck</button>
        <button onClick={saveDraft}>Save Draft</button>
        <button onClick={exportAsPng}>Export as PNG</button>
      </div>
      <div className="auth-controls">
        {user ? (
          <>
            <span>Welcome, {user.displayName}</span>
            <button onClick={handleSignOut}>Sign Out</button>
          </>
        ) : (
          <button onClick={handleSignIn}>Sign in with Google</button>
        )}
      </div>
      <MapContainer center={[42.35, -70.9]} zoom={13} style={{ height: "100%", width: "100%", zIndex: 0 }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <SVGOverlay bounds={[[42.3, -71], [42.4, -70.8]]}>
          <SvgElements elements={elements} />
        </SVGOverlay>
        <MapEvents />
      </MapContainer>
    </div>
  );
}

export default App;
