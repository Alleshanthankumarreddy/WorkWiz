import React, { useState, useEffect } from "react";
import api from "../api/axios";
import {
  MagnifyingGlassIcon,
  MapPinIcon,
  StarIcon,
  FunnelIcon,
  UserCircleIcon,
  WrenchIcon,
  XMarkIcon,
  ClockIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";

const allSkillsDefault = [
  "Plumbing",
  "Electrical",
  "Carpentry",
  "Painting",
  "Cleaning",
  "AC Repair",
  "Appliance Repair",
];

const WorkerBrowser = ({
  workers = [],
  loading = false,
  primaryActionLabel = "Action",
  onPrimaryAction,
  onViewProfile,
  showAdminActions = false,
}) => {
const [filteredWorkers, setFilteredWorkers] = useState([]);

const [searchQuery, setSearchQuery] = useState("");
const [location, setLocation] = useState("");
const [sortBy, setSortBy] = useState("rating");
const [availabilityFilter, setAvailabilityFilter] = useState("all");

const [selectedSkills, setSelectedSkills] = useState([]);
const [showFilters, setShowFilters] = useState(false);

useEffect(() => {
  const fetchWorkers = async () => {
    try {
      setLoading(true);

      const res = await axios.get("http://localhost:5000/api/workers");

      setWorkers(res.data.workers || []);
      setFilteredWorkers(res.data.workers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  fetchWorkers();
}, []);

 useEffect(() => {
  let updated = [...workers];

  /* 🔎 Search filter */
  if (searchQuery.trim()) {
    updated = updated.filter(worker =>
      worker.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      worker.serviceName?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }

  /* 📍 Location filter */
  if (location.trim()) {
    updated = updated.filter(worker =>
      worker.location?.toLowerCase().includes(location.toLowerCase())
    );
  }

  /* 🟢 Availability filter */
  if (availabilityFilter !== "all") {
    updated = updated.filter(worker =>
      availabilityFilter === "available"
        ? worker.isAvailable
        : !worker.isAvailable
    );
  }

  /* 🛠 Skills filter */
  if (selectedSkills.length > 0) {
    updated = updated.filter(worker =>
      selectedSkills.every(skill =>
        worker.skills?.includes(skill)
      )
    );
  }

  /* ⭐ Sorting */
  if (sortBy === "rating") {
    updated.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  if (sortBy === "experience") {
    updated.sort((a, b) => (b.experience || 0) - (a.experience || 0));
  }

  setFilteredWorkers(updated);
}, [workers, searchQuery, location, availabilityFilter, selectedSkills, sortBy]);
const toggleSkill = (skill) => {
  setSelectedSkills(prev =>
    prev.includes(skill)
      ? prev.filter(s => s !== skill)
      : [...prev, skill]
  );
};

const clearFilters = () => {
  setSearchQuery("");
  setLocation("");
  setSelectedSkills([]);
  setAvailabilityFilter("all");
  setSortBy("rating");
};

const allSkills = [
  ...new Set(workers.flatMap(worker => worker.skills || []))
];

  const renderStars = (rating = 0) =>
    Array.from({ length: 5 }).map((_, i) => (
      <StarIconSolid
        key={i}
        className={`h-4 w-4 ${
          i < Math.floor(rating) ? "text-yellow-400" : "text-gray-300"
        }`}
      />
    ));

  if (loading) {
    return <div className="text-center py-10">Loading workers...</div>;
  }

  return (
    <div>
      {/* Filters */}
      <div className="bg-white p-4 rounded-xl shadow mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            placeholder="Search worker or service..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border p-2 rounded"
          />
          <input
            placeholder="Location..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="border p-2 rounded"
          />
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="border p-2 rounded"
          >
            <option value="all">All</option>
            <option value="available">Available</option>
            <option value="busy">Busy</option>
          </select>
        </div>

        {/* Skills */}
        <div className="mt-3">
          <button onClick={() => setShowFilters(!showFilters)}>
            Skills Filter
          </button>
          {showFilters && (
            <div className="flex gap-2 flex-wrap mt-2">
              {allSkillsDefault.map((skill) => (
                <button
                  key={skill}
                  onClick={() => toggleSkill(skill)}
                  className={`px-2 py-1 rounded ${
                    selectedSkills.includes(skill)
                      ? "bg-blue-500 text-white"
                      : "bg-gray-100"
                  }`}
                >
                  {skill}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filteredWorkers.map((worker) => (
          <div key={worker._id} className="bg-white p-4 rounded-xl shadow">
            <div className="flex items-center gap-3">
              <img
                src={`http://localhost:5000${worker.profilePhoto}`}
                className="h-14 w-14 rounded-full object-cover"
              />
              <div>
                <div className="font-bold">{worker.name}</div>
                <div className="text-sm text-gray-500">
                  {worker.serviceName}
                </div>
              </div>
            </div>

            <div className="flex mt-2">{renderStars(worker.rating)}</div>
            <div className="text-sm text-gray-500">{worker.location}</div>

            <div className="flex gap-2 mt-3">
              <button
                onClick={() => onPrimaryAction?.(worker)}
                className="flex-1 bg-blue-600 text-white py-1 rounded"
              >
                {primaryActionLabel}
              </button>
              <button
                onClick={() => onViewProfile?.(worker)}
                className="border px-3 rounded"
              >
                Profile
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WorkerBrowser;
