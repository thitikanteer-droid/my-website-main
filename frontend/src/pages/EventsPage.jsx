import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Download,
  Search,
  Filter,
  Calendar,
  Tag,
  Music,
  MoreVertical
} from "lucide-react";
import { api } from "../api";

export default function EventsPage() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const data = await api.adminInventory();
      const { showtimes, zones } = data;

      // Group zone data by showtime to calculate total progress
      const showtimeStats = {};
      zones.forEach(z => {
        if (!showtimeStats[z.showtime_id]) {
          showtimeStats[z.showtime_id] = { sold: 0, total: 0 };
        }
        showtimeStats[z.showtime_id].sold += parseInt(z.seats_sold || 0);
        showtimeStats[z.showtime_id].total += parseInt(z.actual_seats || 0);
      });

      // Map showtimes to our Event model
      const mappedEvents = showtimes.map(s => {
        const stats = showtimeStats[s.showtime_id] || { sold: 0, total: 0 };
        const progress = stats.total > 0 ? Math.round((stats.sold / stats.total) * 100) : 0;

        return {
          id: s.showtime_id,
          title: s.title,
          artist: s.artist,
          date: s.show_date,
          status: progress >= 100 ? "SOLD OUT" : "ACTIVE",
          progress: progress,
          priceRange: getPriceRange(zones, s.showtime_id),
          poster_url: s.poster_url || null
        };
      });

      setEvents(mappedEvents);
    } catch (err) {
      console.error("Failed to fetch events:", err);
    } finally {
      setLoading(false);
    }
  };

  const getPriceRange = (zones, showtimeId) => {
    const showtimeZones = zones.filter(z => z.showtime_id === showtimeId);
    if (showtimeZones.length === 0) return "-";
    const prices = showtimeZones.map(z => z.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? `$${min}` : `$${min} - $${max}`;
  };

  const filteredEvents = events.filter(e => {
    const matchesSearch = e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          e.artist.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === "all" ||
                       (activeTab === "active" && e.status === "ACTIVE") ||
                       (activeTab === "soldout" && e.status === "SOLD OUT");
    return matchesSearch && matchesTab;
  });

  return (
    <div className="eventsPageContent">

      {/* Filter Section */}
      <div className="filterSection">
        <div className="tabs">
          <button
            className={`tabItem ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >All Events</button>
          <button
            className={`tabItem ${activeTab === "active" ? "active" : ""}`}
            onClick={() => setActiveTab("active")}
          >Active</button>
          <button
            className={`tabItem ${activeTab === "soldout" ? "active" : ""}`}
            onClick={() => setActiveTab("soldout")}
          >Sold Out</button>
        </div>
        <div className="searchTools">
          <div className="searchBox">
            <Search size={18} />
            <input
              type="text"
              placeholder="Filter by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button className="evtFilterBtn">
            <Filter size={18} />
          </button>
        </div>
      </div>

      {/* Grid Section */}
      <div className="eventsGrid">
        {filteredEvents.map((event) => (
          <div className="eventCard" key={event.id}>
            <div className="cardMedia">
              <span className={`statusBadge ${event.status.toLowerCase().replace(" ", "")}`}>
                {event.status}
              </span>
              {event.poster_url ? (
                <img
                  src={`${event.poster_url.startsWith("http") ? "" : "http://localhost:8000"}${event.poster_url}`}
                  alt={event.title}
                  className="cardPosterImg"
                />
              ) : (
                <div className="mediaPlaceholder">
                  <Music size={48} strokeWidth={1} />
                </div>
              )}
              <button className="cardOptions" onClick={() => navigate(`/admin/events/new?edit=${event.id}`)}>
                <MoreVertical size={18} />
              </button>
            </div>
            <div className="cardBody">
              <h3 className="eventTitle">{event.title}</h3>
              <p className="artistName">{event.artist}</p>

              <div className="eventMeta">
                <div className="metaItem">
                  <Calendar size={14} />
                  <span>{event.date}</span>
                </div>
                <div className="metaItem price">
                  <Tag size={14} />
                  <span>{event.priceRange}</span>
                </div>
              </div>

              <div className="progressArea">
                <div className="progressHeader">
                  <span>SALES PROGRESS</span>
                  <strong>{event.progress}%</strong>
                </div>
                <div className="evtProgressBar">
                  <div className="evtProgressFill" style={{ width: `${event.progress}%` }} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {loading && <div className="evtLoading">Scanning Database...</div>}
      {!loading && filteredEvents.length === 0 && (
        <div className="emptyState">
          <p>No events found matching your criteria.</p>
        </div>
      )}

    </div>
  );
}
