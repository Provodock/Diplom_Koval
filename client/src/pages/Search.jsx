import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { useT } from '../context/useT';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const STORAGE_KEY_Q = 'search_query';
const STORAGE_KEY_R = 'search_results';

export default function Search() {
    const t = useT();
    const [query, setQuery] = useState(() => sessionStorage.getItem(STORAGE_KEY_Q) || '');
    const [results, setResults] = useState(() => {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY_R);
            return saved ? JSON.parse(saved) : null;
        } catch { return null; }
    });
    const [loading, setLoading] = useState(false);
    const [topGroups, setTopGroups] = useState([]);

    useEffect(() => {
        axios.get('/api/stats/top-groups', { withCredentials: true })
            .then(res => setTopGroups(res.data))
            .catch(console.error);
    }, []);

    const executeSearch = async (searchQuery) => {
        setLoading(true);
        try {
            const res = await axios.get(`/api/search?q=${encodeURIComponent(searchQuery)}`);
            setResults(res.data);
            sessionStorage.setItem(STORAGE_KEY_R, JSON.stringify(res.data));
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    const handleSearch = async (e) => {
        if (e) e.preventDefault();
        if (!query.trim()) return;
        sessionStorage.setItem(STORAGE_KEY_Q, query);
        executeSearch(query);
    };

    const handleQueryChange = (e) => {
        const val = e.target.value;
        setQuery(val);
        if (!val.trim()) {
            setResults(null);
            sessionStorage.removeItem(STORAGE_KEY_Q);
            sessionStorage.removeItem(STORAGE_KEY_R);
        }
    };

    return (
        <>
            <div className="hero-section" style={{ padding: '50px 20px', marginTop: 0 }}>
                <h1 className="hero-title" style={{ fontSize: '2em' }}>{t.searchStudentsHeading}</h1>
                <form className="search-form" onSubmit={handleSearch}>
                    <input className="search-input-hero" type="text" value={query} onChange={handleQueryChange} placeholder={t.search} />
                    <button className="search-btn-hero" type="submit">{t.findBtn}</button>
                </form>
            </div>

            <div className="container">
                {results === null && topGroups.length > 0 && (
                    <div className="card" style={{ marginBottom: 30 }}>
                        <h3 style={{ textAlign: 'center', marginBottom: 20 }}>{t.topGroupsRanking}</h3>
                        <div style={{ width: '100%', height: 300 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={topGroups} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                                    <XAxis dataKey="name" stroke="#555" />
                                    <YAxis hide domain={[0, 100]} />
                                    <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: 8 }} formatter={(val) => [`${val}%`, t.avgScoreCol]} />
                                    <Bar dataKey="avgScore" radius={[4, 4, 0, 0]} label={{ position: 'top', fill: '#555', fontWeight: 'bold', formatter: (val) => `${val}%` }}>
                                        {topGroups.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.avgScore >= 70 ? '#27ae60' : (entry.avgScore >= 50 ? '#f39c12' : '#e74c3c')} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
                {loading && <p style={{ textAlign: 'center' }}>{t.searching}</p>}
                {results !== null && results.length === 0 && <div className="card"><p style={{ textAlign: 'center', color: '#999' }}>{t.noResultsFor.replace('{query}', query)}</p></div>}
                {results && results.length > 0 && (
                    <div className="card">
                        <h3>{t.resultsCount.replace('{count}', results.length)}</h3>
                        <div className="table-wrapper">
                            <table>
                                <thead><tr><th>{t.fullName}</th><th>{t.group}</th><th>{t.coursesCount}</th><th>{t.avgScoreCol}</th></tr></thead>
                                <tbody>
                                    {results.map(s => (
                                        <tr key={s.id}>
                                            <td><Link to={`/student/${s.id}`} className="student-link">{s.fullName}</Link></td>
                                            <td>{s.groupName || '—'}</td>
                                            <td>{s.courseCount}</td>
                                            <td>
                                                <span style={{ fontWeight: 'bold', color: s.avgScore >= 50 ? '#27ae60' : '#e74c3c' }}>{s.avgScore}%</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
