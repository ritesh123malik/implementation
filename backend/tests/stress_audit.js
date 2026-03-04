/**
 * stress_audit.js
 * 
 * Extreme Production Stress Test & Security Audit Harness.
 * Simulates 1000 concurrent users and high RPS.
 */

const autocannon = require('autocannon');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000/api';
const CONCURRENT_USERS = 1000;
const DURATION = 30; // seconds

// ─── Scenario Definitions ───────────────────────────────────────────────────

async function runLoadTest() {
    console.log(`🚀 Starting Load Simulation: ${CONCURRENT_USERS} concurrent users, ${DURATION}s duration...`);

    const result = await autocannon({
        url: BASE_URL + '/items',
        connections: CONCURRENT_USERS,
        duration: DURATION,
        pipelining: 1,
        headers: {
            'Content-Type': 'application/json',
            'X-Stress-Test-Key': 'ELITE_STRESS_2026'
        },
        requests: [
            {
                method: 'GET',
                path: '/items'
            },
            {
                method: 'GET',
                path: '/items?limit=50'
            },
            {
                method: 'POST',
                path: '/items',
                body: JSON.stringify({
                    type: 'Lost',
                    item: 'Stress Test Wallet',
                    desc: 'Artificial load item',
                    lat: '26.9124',
                    lng: '75.7873'
                })
            }
        ]
    });

    console.log(autocannon.print(result));

    // Save results
    fs.writeFileSync(
        path.join(__dirname, 'stress_results.json'),
        JSON.stringify(result, null, 2)
    );

    return result;
}

// ─── Security Audit Helpers ──────────────────────────────────────────────────

async function auditSecurity() {
    console.log('🛡️ Starting Security Vulnerability Scan...');

    const payloads = {
        xss: '<script>alert("XSS")</script>',
        sqli: "' OR '1'='1' --",
        nosqli: { "$gt": "" }
    };

    const results = [];
    const axiosConfig = {
        timeout: 5000,
        headers: { 'X-Stress-Test-Key': 'ELITE_STRESS_2026' }
    };

    // Test POST /api/items for XSS
    try {
        console.log('   - Testing XSS Injection...');
        const res = await axios.post(`${BASE_URL}/items`, {
            item: payloads.xss,
            type: 'Lost',
            desc: payloads.xss
        }, axiosConfig);
        results.push({ test: 'XSS Injection', status: res.status });
    } catch (err) {
        results.push({ test: 'XSS Injection', error: err.message });
    }

    // Test SQL Injection via query params
    try {
        console.log('   - Testing SQL Injection...');
        const res = await axios.get(`${BASE_URL}/items?cursor=${encodeURIComponent(payloads.sqli)}`, axiosConfig);
        results.push({ test: 'SQL Injection', status: res.status });
    } catch (err) {
        results.push({ test: 'SQL Injection', error: err.message });
    }

    console.log('✅ Security Scan Results Captured.');
    return results;
}

// ─── Execution ─────────────────────────────────────────────────────────────

async function main() {
    try {
        // 1. Audit Security first (while server is idle)
        const securityResults = await auditSecurity();

        // 2. Run High Load Simulation
        const loadResults = await runLoadTest();

        console.log('\n--- Stress Audit Summary ---');
        console.log(`Requests/sec: ${loadResults.requests.average}`);
        console.log(`Latency (p99): ${loadResults.latency.p99}ms`);
        console.log(`Errors: ${loadResults.errors}`);

    } catch (err) {
        console.error('Audit crashed:', err);
    }
}

main();
