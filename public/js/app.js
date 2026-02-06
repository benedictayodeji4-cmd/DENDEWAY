document.addEventListener('DOMContentLoaded', () => {
    // --- Navigation Toggle ---
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');

    if (navToggle && navMenu) {
        navToggle.addEventListener('click', () => {
            navToggle.classList.toggle('active');
            navMenu.classList.toggle('active');

            // Accessibility
            const isExpanded = navToggle.classList.contains('active');
            navToggle.setAttribute('aria-expanded', isExpanded);
        });
    }

    // Close menu when clicking a link
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            navToggle.classList.remove('active');
            navMenu.classList.remove('active');
            navToggle.setAttribute('aria-expanded', 'false');
        });
    });

    // --- Navbar Scroll Effect ---
    const navbar = document.querySelector('.navbar');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // --- Scroll Animations (Intersection Observer) ---
    const observerOptions = {
        root: null, // Use the viewport as the container
        rootMargin: '0px',
        threshold: 0.1 // Trigger when 10% of the element is visible
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target); // Only animate once
            }
        });
    }, observerOptions);

    const scrollElements = document.querySelectorAll('.scroll-reveal');
    scrollElements.forEach(el => observer.observe(el));


    // --- Mileage & Price Calculation Logic ---
    const RATE_PER_KM = 120;
    const OWO_LAT = 7.1989;
    const OWO_LON = 5.5932;

    const priceDisplay = document.getElementById('priceDisplay');
    const estimatedPrice = document.getElementById('estimatedPrice');
    const estimatedDistance = document.getElementById('estimatedDistance');

    function calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Radius of the earth in km
        const dLat = deg2rad(lat2 - lat1);
        const dLon = deg2rad(lon2 - lon1);
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const d = R * c; // Distance in km
        return d;
    }

    function deg2rad(deg) {
        return deg * (Math.PI / 180);
    }

    function updatePrice() {
        const lat1 = document.getElementById('pickup-lat').value;
        const lon1 = document.getElementById('pickup-lon').value;
        const lat2 = document.getElementById('dropoff-lat').value;
        const lon2 = document.getElementById('dropoff-lon').value;

        if (lat1 && lon1 && lat2 && lon2) {
            const distance = calculateDistance(lat1, lon1, lat2, lon2);
            const price = Math.max(400, Math.round(distance * RATE_PER_KM)); // Min fee 400

            priceDisplay.style.display = 'block';
            estimatedPrice.textContent = `₦${price.toLocaleString()}`;
            estimatedDistance.textContent = `(${distance.toFixed(1)} km calculation)`;

            // Store price for the WhatsApp message
            window.currentBookingPrice = price;
            window.currentBookingDist = distance.toFixed(1);
        }
    }

    // --- Autocomplete Logic using Photon API ---
    const LOCAL_LANDMARKS = [
        { name: "Achievers University", label: "Achievers University, Owo", lat: 7.1736, lon: 5.5342 },
        { name: "Federal Medical Centre", label: "FMC (Federal Medical Centre), Owo", lat: 7.1945, lon: 5.5891 },
        { name: "Rufus Giwa Polytechnic", label: "RUGIPO (Rufus Giwa Poly), Owo", lat: 7.2185, lon: 5.6124 },
        { name: "Mydas Hotel and Resort", label: "Mydas Hotel and Resort, Owo", lat: 7.2136, lon: 5.5682 },
        { name: "Mydas Hotel Annex", label: "Mydas Hotel Annex, Owo", lat: 7.2140, lon: 5.5700 },
        { name: "Laide Restaurant", label: "Laide Restaurant, Owo", lat: 7.1950, lon: 5.5860 },
        { name: "Triple Tee Restaurant", label: "Triple Tee Restaurant, Owo", lat: 7.1985, lon: 5.5830 },
        { name: "Chancery Hotel", label: "Chancery Hotel, Owo", lat: 7.1990, lon: 5.5840 },
        { name: "A&B Hotel", label: "A&B First Diamond Hotel, Owo", lat: 7.2138, lon: 5.5571 },
        { name: "Olowo Palace", label: "The Olowo of Owo Palace", lat: 7.1970, lon: 5.5800 },
        { name: "MKO Abiola Market", label: "MKO Abiola Market, Owo", lat: 7.1920, lon: 5.5850 },
        { name: "Oja Oba Market", label: "Oja Oba Market, Owo", lat: 7.1980, lon: 5.5820 }
    ];

    function escapeHTML(str) {
        if (!str) return "";
        return str.replace(/[&<>"']/g, function (m) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[m];
        });
    }

    function setupAutocomplete(inputId, resultsId, latId, lonId) {
        const input = document.getElementById(inputId);
        const results = document.getElementById(resultsId);
        let timeout = null;

        input.addEventListener('input', () => {
            clearTimeout(timeout);
            const query = input.value.toLowerCase();

            if (query.length < 2) {
                results.style.display = 'none';
                return;
            }

            // check local landmarks first for lightning speed
            const matchedLandmarks = LOCAL_LANDMARKS.filter(l =>
                l.name.toLowerCase().includes(query) || l.label.toLowerCase().includes(query)
            );

            results.innerHTML = '<div class="result-item" style="opacity: 0.6; pointer-events: none;">Searching for locations...</div>';
            results.style.display = 'block';

            timeout = setTimeout(async () => {
                try {
                    // Broadened BBOX for Owo/Ondo region
                    const BBOX = "5.20,7.00,5.90,7.40";
                    const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${OWO_LAT}&lon=${OWO_LON}&bbox=${BBOX}&limit=10`);
                    const data = await response.json();

                    results.innerHTML = '';
                    let features = data.features;

                    // Merge results prioritizing local landmarks
                    results.style.display = 'block';

                    // 1. Add Local Landmarks
                    matchedLandmarks.forEach(l => {
                        const div = document.createElement('div');
                        div.className = 'result-item';
                        // Sanitize labels
                        const sanitizedLabel = escapeHTML(l.label);
                        div.innerHTML = `<span style="font-weight:700">📍 ${sanitizedLabel}</span><br><small style="color:var(--primary)">Popular Landmark</small>`;
                        div.addEventListener('click', () => {
                            input.value = l.label;
                            document.getElementById(latId).value = l.lat;
                            document.getElementById(lonId).value = l.lon;
                            results.style.display = 'none';
                            updatePrice();
                        });
                        results.appendChild(div);
                    });

                    // 2. Add API Results
                    features.forEach(feature => {
                        const props = feature.properties;
                        const name = props.name || props.street || props.city || 'Location';
                        const street = props.street || '';
                        const city = props.city || props.town || '';

                        let labelParts = [];
                        if (name && name !== street) labelParts.push(name);
                        if (street) labelParts.push(street);
                        if (city) labelParts.push(city);
                        const fullLabel = labelParts.join(', ');

                        // Skip if it looks like we already have a better local match
                        if (matchedLandmarks.some(l => l.label.includes(name))) return;

                        const div = document.createElement('div');
                        div.className = 'result-item';
                        // Sanitize API inputs
                        const sanitizedName = escapeHTML(name);
                        const sanitizedParts = labelParts.slice(1).map(p => escapeHTML(p)).join(', ') || 'Owo, Ondo State';

                        div.innerHTML = `<span style="font-weight:600">${sanitizedName}</span><br><small style="color:var(--text-muted)">${sanitizedParts}</small>`;

                        div.addEventListener('click', () => {
                            input.value = fullLabel;
                            document.getElementById(latId).value = feature.geometry.coordinates[1];
                            document.getElementById(lonId).value = feature.geometry.coordinates[0];
                            results.style.display = 'none';
                            updatePrice();
                        });
                        results.appendChild(div);
                    });

                    if (results.children.length === 0) {
                        results.style.display = 'none';
                    }
                } catch (error) {
                    console.error('Autocomplete error:', error);
                }
            }, 300);
        });

        // Close results when clicking outside
        document.addEventListener('click', (e) => {
            if (e.target !== input) {
                results.style.display = 'none';
            }
        });
    }

    setupAutocomplete('pickup', 'pickup-results', 'pickup-lat', 'pickup-lon');
    setupAutocomplete('dropoff', 'dropoff-results', 'dropoff-lat', 'dropoff-lon');

    // --- WhatsApp Order Form Handler ---
    const orderForm = document.getElementById('orderForm');

    if (orderForm) {
        orderForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const name = document.getElementById('name').value;
            const phone = document.getElementById('phone').value;
            const pickup = document.getElementById('pickup').value;
            const dropoff = document.getElementById('dropoff').value;
            const price = window.currentBookingPrice || "Calculating...";
            const dist = window.currentBookingDist || "0";

            if (!name || !phone || !pickup || !dropoff) {
                alert('Please fill in all fields.');
                return;
            }

            // Construct WhatsApp Message
            const phoneNumber = "2349020448756";
            const formattedPrice = typeof price === 'number' ? `₦${price.toLocaleString()}` : price;
            const text = `Hello DENDEWAY, I would like to book a rider.%0A%0A*Name:* ${encodeURIComponent(name)}%0A*Customer Phone:* ${encodeURIComponent(phone)}%0A*Pickup:* ${encodeURIComponent(pickup)}%0A*Dropoff:* ${encodeURIComponent(dropoff)}%0A*Est. Distance:* ${dist} km%0A*Est. Price:* ${encodeURIComponent(formattedPrice)}`;

            const whatsappUrl = `https://wa.me/${phoneNumber}?text=${text}`;
            window.open(whatsappUrl, '_blank');
        });
    }
});
