/**
 * Simple Network Connectivity Test
 * Tests if Node.js can reach Supabase servers
 * Run: node test-network.js
 */

const https = require('https');
const dns = require('dns').promises;

console.log('\n🌐 Network Connectivity Test for Supabase\n');
console.log('━'.repeat(60));

const hostname = 'xzqoldclcgltfevpvfxo.supabase.co';

async function testDNS() {
  console.log('\n1️⃣  Testing DNS Resolution...');
  try {
    const addresses = await dns.resolve4(hostname);
    console.log('   ✅ DNS Resolution successful');
    console.log('   IP Addresses:', addresses.join(', '));
    return true;
  } catch (error) {
    console.log('   ❌ DNS Resolution failed:', error.message);
    return false;
  }
}

async function testHTTPS() {
  console.log('\n2️⃣  Testing HTTPS Connection...');
  
  return new Promise((resolve) => {
    const options = {
      hostname: hostname,
      port: 443,
      method: 'GET',
      path: '/auth/v1/health',
      timeout: 15000 // 15 second timeout
    };

    const req = https.request(options, (res) => {
      console.log('   ✅ Connection successful!');
      console.log('   Status Code:', res.statusCode);
      console.log('   HTTP Version:', res.httpVersion);
      
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log('   Response:', data.substring(0, 100));
        resolve(true);
      });
    });

    req.on('error', (error) => {
      console.log('   ❌ Connection failed:', error.message);
      console.log('   Error code:', error.code);
      
      if (error.code === 'ETIMEDOUT' || error.code === 'ESOCKETTIMEDOUT') {
        console.log('\n   💡 Timeout detected - possible causes:');
        console.log('      - Firewall blocking connection');
        console.log('      - VPN interfering with connection');
        console.log('      - Network latency issues');
        console.log('      - Proxy configuration needed');
      }
      
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('   ❌ Request timed out after 15 seconds');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

async function testSupabaseAuth() {
  console.log('\n3️⃣  Testing Supabase Auth API...');
  
  return new Promise((resolve) => {
    const options = {
      hostname: hostname,
      port: 443,
      method: 'GET',
      path: '/auth/v1/settings',
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      console.log('   ✅ Auth API accessible');
      console.log('   Status:', res.statusCode);
      
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          console.log('   Auth provider:', json.external?.length || 0, 'providers configured');
        } catch (e) {
          console.log('   Response received (not JSON)');
        }
        resolve(true);
      });
    });

    req.on('error', (error) => {
      console.log('   ❌ Cannot reach Auth API:', error.message);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('   ❌ Request timed out');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

async function runTests() {
  const dnsOk = await testDNS();
  const httpsOk = await testHTTPS();
  const authOk = await testSupabaseAuth();

  console.log('\n' + '━'.repeat(60));
  console.log('\n📊 Test Results Summary:\n');
  console.log('   DNS Resolution:', dnsOk ? '✅ PASS' : '❌ FAIL');
  console.log('   HTTPS Connection:', httpsOk ? '✅ PASS' : '❌ FAIL');
  console.log('   Supabase Auth API:', authOk ? '✅ PASS' : '❌ FAIL');

  console.log('\n' + '━'.repeat(60));

  if (dnsOk && httpsOk && authOk) {
    console.log('\n✅ All network tests passed!');
    console.log('\nThe connection timeout issue is likely caused by:');
    console.log('   ❌ Invalid API key format in backend/.env');
    console.log('\n📝 Next steps:');
    console.log('   1. Get correct service_role JWT key from Supabase Dashboard');
    console.log('   2. Update SUPABASE_SERVICE_ROLE_KEY in backend/.env');
    console.log('   3. Key must start with: eyJ... (not sb_secret_)');
    console.log('   4. Restart backend server');
    console.log('\n');
  } else if (!dnsOk) {
    console.log('\n❌ DNS resolution failed!');
    console.log('\n📝 Troubleshooting:');
    console.log('   1. Check internet connection');
    console.log('   2. Try different DNS server (e.g., 8.8.8.8)');
    console.log('   3. Flush DNS cache: ipconfig /flushdns');
    console.log('   4. Check if domain is blocked');
    console.log('\n');
  } else if (!httpsOk) {
    console.log('\n❌ HTTPS connection failed!');
    console.log('\n📝 Troubleshooting:');
    console.log('   1. Check firewall settings');
    console.log('   2. Disable VPN temporarily');
    console.log('   3. Check antivirus settings');
    console.log('   4. Try from different network');
    console.log('   5. Check if proxy configuration is needed');
    console.log('\n   PowerShell command to test:');
    console.log('   Test-NetConnection xzqoldclcgltfevpvfxo.supabase.co -Port 443');
    console.log('\n');
  } else {
    console.log('\n⚠️  Basic connection works but Auth API failed');
    console.log('\nThis might be a temporary Supabase issue or API key problem.');
    console.log('Check: https://status.supabase.com/');
    console.log('\n');
  }

  console.log('See docs/SUPABASE_TROUBLESHOOTING.md for detailed guide\n');
}

runTests().catch(console.error);
