#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class AgriConnectAPITester:
    def __init__(self, base_url="https://agriconnect-farm-2.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.farmer_token = None
        self.buyer_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
            self.failed_tests.append({"test": name, "error": details})

    def make_request(self, method, endpoint, data=None, token=None):
        """Make HTTP request with proper headers"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            else:
                return None, f"Unsupported method: {method}"

            return response, None
        except requests.exceptions.RequestException as e:
            return None, str(e)

    def test_root_endpoint(self):
        """Test root API endpoint"""
        response, error = self.make_request('GET', '')
        if error:
            self.log_test("Root Endpoint", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Root Endpoint", success, f"Status: {response.status_code}")
        return success

    def test_seed_data(self):
        """Test seeding initial data"""
        response, error = self.make_request('POST', 'seed')
        if error:
            self.log_test("Seed Data", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Seed Data", success, f"Status: {response.status_code}")
        return success

    def test_admin_login(self):
        """Test admin login"""
        data = {
            "email": "admin@agriconnect.com",
            "password": "admin123"
        }
        response, error = self.make_request('POST', 'auth/login', data)
        if error:
            self.log_test("Admin Login", False, error)
            return False
        
        if response.status_code == 200:
            result = response.json()
            self.admin_token = result.get('token')
            success = self.admin_token is not None
            self.log_test("Admin Login", success, "Token received" if success else "No token in response")
            return success
        else:
            self.log_test("Admin Login", False, f"Status: {response.status_code}")
            return False

    def test_farmer_registration(self):
        """Test farmer registration"""
        data = {
            "name": "Test Farmer",
            "email": "farmer@test.com",
            "password": "password123",
            "phone": "9876543210",
            "role": "farmer",
            "city": "kolkata",
            "address": "Test Address"
        }
        response, error = self.make_request('POST', 'auth/register', data)
        if error:
            self.log_test("Farmer Registration", False, error)
            return False
        
        if response.status_code == 200:
            result = response.json()
            self.farmer_token = result.get('token')
            success = self.farmer_token is not None
            self.log_test("Farmer Registration", success, "Token received" if success else "No token in response")
            return success
        else:
            self.log_test("Farmer Registration", False, f"Status: {response.status_code}")
            return False

    def test_buyer_registration(self):
        """Test buyer registration"""
        data = {
            "name": "Test Buyer",
            "email": "buyer@test.com",
            "password": "password123",
            "phone": "9876543211",
            "role": "buyer",
            "city": "chennai",
            "address": "Test Buyer Address"
        }
        response, error = self.make_request('POST', 'auth/register', data)
        if error:
            self.log_test("Buyer Registration", False, error)
            return False
        
        if response.status_code == 200:
            result = response.json()
            self.buyer_token = result.get('token')
            success = self.buyer_token is not None
            self.log_test("Buyer Registration", success, "Token received" if success else "No token in response")
            return success
        else:
            self.log_test("Buyer Registration", False, f"Status: {response.status_code}")
            return False

    def test_get_prices(self):
        """Test getting vegetable prices"""
        response, error = self.make_request('GET', 'prices')
        if error:
            self.log_test("Get Prices", False, error)
            return False
        
        if response.status_code == 200:
            prices = response.json()
            success = len(prices) > 0
            self.log_test("Get Prices", success, f"Found {len(prices)} vegetables" if success else "No prices found")
            return success
        else:
            self.log_test("Get Prices", False, f"Status: {response.status_code}")
            return False

    def test_get_prices_by_city(self):
        """Test getting prices by city"""
        response, error = self.make_request('GET', 'prices/kolkata')
        if error:
            self.log_test("Get Prices by City", False, error)
            return False
        
        if response.status_code == 200:
            prices = response.json()
            success = len(prices) > 0
            self.log_test("Get Prices by City", success, f"Found {len(prices)} vegetables for Kolkata" if success else "No prices found")
            return success
        else:
            self.log_test("Get Prices by City", False, f"Status: {response.status_code}")
            return False

    def test_collection_points(self):
        """Test getting collection points"""
        response, error = self.make_request('GET', 'collection-points')
        if error:
            self.log_test("Get Collection Points", False, error)
            return False
        
        if response.status_code == 200:
            points = response.json()
            success = len(points) > 0
            self.log_test("Get Collection Points", success, f"Found {len(points)} collection points" if success else "No collection points found")
            return success
        else:
            self.log_test("Get Collection Points", False, f"Status: {response.status_code}")
            return False

    def test_calculator(self):
        """Test earnings calculator"""
        params = "vegetable_name=Tomato&quantity_kg=10&destination_city=kolkata"
        response, error = self.make_request('POST', f'calculator?{params}')
        if error:
            self.log_test("Calculator", False, error)
            return False
        
        if response.status_code == 200:
            result = response.json()
            required_fields = ['gross_amount', 'transport_cost', 'commission', 'net_earnings']
            success = all(field in result for field in required_fields)
            self.log_test("Calculator", success, "All calculation fields present" if success else "Missing calculation fields")
            return success
        else:
            self.log_test("Calculator", False, f"Status: {response.status_code}")
            return False

    def test_farmer_sell_request(self):
        """Test creating sell request as farmer"""
        if not self.farmer_token:
            self.log_test("Farmer Sell Request", False, "No farmer token available")
            return False
        
        data = {
            "vegetable_name": "Tomato",
            "quantity_kg": 50,
            "destination_city": "delhi"
        }
        response, error = self.make_request('POST', 'sell-requests', data, self.farmer_token)
        if error:
            self.log_test("Farmer Sell Request", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Farmer Sell Request", success, f"Status: {response.status_code}")
        return success

    def test_buyer_buy_request(self):
        """Test creating buy request as buyer"""
        if not self.buyer_token:
            self.log_test("Buyer Buy Request", False, "No buyer token available")
            return False
        
        data = {
            "vegetable_name": "Potato",
            "quantity_kg": 30,
            "preferred_city": "chennai"
        }
        response, error = self.make_request('POST', 'buy-requests', data, self.buyer_token)
        if error:
            self.log_test("Buyer Buy Request", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Buyer Buy Request", success, f"Status: {response.status_code}")
        return success

    def test_admin_stats(self):
        """Test admin stats endpoint"""
        if not self.admin_token:
            self.log_test("Admin Stats", False, "No admin token available")
            return False
        
        response, error = self.make_request('GET', 'admin/stats', token=self.admin_token)
        if error:
            self.log_test("Admin Stats", False, error)
            return False
        
        if response.status_code == 200:
            stats = response.json()
            required_fields = ['total_farmers', 'total_buyers', 'total_sell_requests', 'total_buy_requests']
            success = all(field in stats for field in required_fields)
            self.log_test("Admin Stats", success, "All stat fields present" if success else "Missing stat fields")
            return success
        else:
            self.log_test("Admin Stats", False, f"Status: {response.status_code}")
            return False

    def test_admin_price_update(self):
        """Test admin price update"""
        if not self.admin_token:
            self.log_test("Admin Price Update", False, "No admin token available")
            return False
        
        data = {
            "vegetable_name": "Tomato",
            "kolkata_price": 45,
            "chennai_price": 40,
            "delhi_price": 50
        }
        response, error = self.make_request('PUT', 'prices/Tomato', data, self.admin_token)
        if error:
            self.log_test("Admin Price Update", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Admin Price Update", success, f"Status: {response.status_code}")
        return success

    def test_get_notifications(self):
        """Test getting notifications"""
        if not self.farmer_token:
            self.log_test("Get Notifications", False, "No farmer token available")
            return False
        
        response, error = self.make_request('GET', 'notifications', token=self.farmer_token)
        if error:
            self.log_test("Get Notifications", False, error)
            return False
        
        success = response.status_code == 200
        self.log_test("Get Notifications", success, f"Status: {response.status_code}")
        return success

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting AgriConnect API Tests...")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)

        # Basic tests
        self.test_root_endpoint()
        self.test_seed_data()
        
        # Authentication tests
        self.test_admin_login()
        self.test_farmer_registration()
        self.test_buyer_registration()
        
        # Public endpoints
        self.test_get_prices()
        self.test_get_prices_by_city()
        self.test_collection_points()
        self.test_calculator()
        
        # User-specific tests
        self.test_farmer_sell_request()
        self.test_buyer_buy_request()
        self.test_get_notifications()
        
        # Admin tests
        self.test_admin_stats()
        self.test_admin_price_update()

        # Print summary
        print("=" * 50)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = AgriConnectAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())