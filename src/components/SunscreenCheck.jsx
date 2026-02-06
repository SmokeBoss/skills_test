import React, { useState, useEffect } from 'react';
import './SunscreenCheck.css';

const SunscreenCheck = () => {
    const [viewState, setViewState] = useState('question'); // question, analyzing, result, error, denied
    const [uvIndex, setUvIndex] = useState(null);
    const [locationName, setLocationName] = useState('');
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        let timer;
        if (viewState === 'question') {
            // Auto-start the check after a brief pause to let users see the question
            timer = setTimeout(() => {
                startCheck();
            }, 1500);
        }
        return () => clearTimeout(timer);
    }, [viewState]);

    const startCheck = () => {
        setViewState('analyzing');
        if (!navigator.geolocation) {
            setViewState('error');
            setErrorMsg('Geolocation is not supported by your browser');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                    // Parallel fetch for speed
                    const [weatherRes, geoRes] = await Promise.all([
                        fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=uv_index_max&timezone=auto`),
                        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`)
                    ]);

                    if (!weatherRes.ok) throw new Error('Weather data fetch failed');

                    const weatherData = await weatherRes.json();
                    const maxUv = weatherData.daily.uv_index_max[0];
                    setUvIndex(maxUv);

                    // Reverse Geocoding Logic
                    let locName = `${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°W`;
                    if (geoRes.ok) {
                        const geoData = await geoRes.json();
                        const addr = geoData.address;
                        // City preference
                        const city = addr.city || addr.town || addr.village || addr.hamlet;
                        // Region preference (if no city or for detailed view)
                        const region = addr.county || addr.state || addr.region || addr.country;

                        if (city) {
                            locName = city;
                        } else if (region) {
                            locName = region; // Fallback for 200km/remote rule
                        }
                    }
                    setLocationName(locName);

                    // Artificial delay for "suspense" / animation
                    setTimeout(() => {
                        setViewState('result');
                    }, 1500);

                } catch (err) {
                    setViewState('error');
                    setErrorMsg('Failed to fetch data');
                    console.error(err);
                }
            },
            (err) => {
                setViewState('denied');
                setErrorMsg('Location access denied. Please enable location services.');
                console.error(err);
            }
        );
    };

    const getRecommendation = (uv) => {
        if (uv === null) return { text: '...', subtext: 'Calculating...' };
        if (uv >= 3) return { text: 'YES', subtext: `UV Index is ${uv}. Protection required.` };
        return { text: 'NO', subtext: `UV Index is ${uv}. You are safe.` };
    };

    const renderContent = () => {
        switch (viewState) {
            case 'question':
                return (
                    <div className="status-question">
                        <h2>Should I apply sunscreen?</h2>
                    </div>
                );
            case 'analyzing':
                return (
                    <div className="status-loading">
                        <h2>Analyzing Atmosphere...</h2>
                        <div className="loader"></div>
                    </div>
                );
            case 'error':
            case 'denied':
                return (
                    <div className="status-error">
                        <h2>Oops</h2>
                        <p>{errorMsg}</p>
                        <button className="retry-btn" onClick={() => setViewState('question')}>Try Again</button>
                    </div>
                );
            case 'result':
                const recommendation = getRecommendation(uvIndex);
                return (
                    <div className="status-result">
                        <h1 className="recommendation-text">{recommendation.text}</h1>
                        <p className="recommendation-subtext">{recommendation.subtext}</p>
                        <p className="location-info">{locationName}</p>
                        <button className="reset-btn" onClick={() => setViewState('question')}>Check Again</button>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div className="sunscreen-check-container">
            {renderContent()}
        </div>
    );
};

export default SunscreenCheck;
