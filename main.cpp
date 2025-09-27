#include <iostream>
#include <string>
#include <vector>
#include <sstream>
#include <cmath>
#include <chrono>
#include <thread>
#include <mutex>
#include <atomic>
#include "CivetServer.h"

using namespace std;

struct SineWaveParams {
    atomic<double> amplitude{1.0};
    atomic<double> offset{0.0};
    mutable mutex data_mutex;
    vector<pair<double, double>> data_points;
    chrono::steady_clock::time_point start_time;

    SineWaveParams() {
        start_time = chrono::steady_clock::now();
    }
};

SineWaveParams g_sine_params;

void updateSineWaveData() {
    while (true) {
        auto current_time = chrono::steady_clock::now();
        auto elapsed = chrono::duration_cast<chrono::milliseconds>(current_time - g_sine_params.start_time).count();

        double time_sec = elapsed / 1000.0;
        double frequency = 1.0; // 1 Hz
        double amplitude = g_sine_params.amplitude.load();
        double offset = g_sine_params.offset.load();
        double value = amplitude * sin(2 * M_PI * frequency * time_sec) + offset;

        {
            lock_guard<mutex> lock(g_sine_params.data_mutex);
            g_sine_params.data_points.push_back({time_sec, value});

            // Keep only last 1000 points (10 seconds at 10ms intervals)
            if (g_sine_params.data_points.size() > 1000) {
                g_sine_params.data_points.erase(g_sine_params.data_points.begin());
            }
        }

        this_thread::sleep_for(chrono::milliseconds(10));
    }
}

class ApiHandler : public CivetHandler
{
public:
    bool handleGet(CivetServer *server, struct mg_connection *conn) override
    {
        const struct mg_request_info *ri = mg_get_request_info(conn);
        string uri = ri->request_uri;

        if (uri == "/" || uri == "/index.html") {
            // Serve the main HTML page from file
            mg_send_file(conn, "index.html");
        } else {
            // JSON endpoints
            mg_printf(conn, "HTTP/1.1 200 OK\r\n");
            mg_printf(conn, "Content-Type: application/json\r\n");
            mg_printf(conn, "Access-Control-Allow-Origin: *\r\n");
            mg_printf(conn, "\r\n");

            if (uri == "/api/sinewave") {
                lock_guard<mutex> lock(g_sine_params.data_mutex);
                mg_printf(conn, "{\"points\":[");
                for (size_t i = 0; i < g_sine_params.data_points.size(); ++i) {
                    if (i > 0) mg_printf(conn, ",");
                    mg_printf(conn, "{\"time\":%.3f,\"value\":%.6f}",
                        g_sine_params.data_points[i].first,
                        g_sine_params.data_points[i].second);
                }
                mg_printf(conn, "]}");
            } else if (uri == "/api/status") {
                mg_printf(conn, "{\"status\":\"running\",\"message\":\"Server is operational\"}");
            } else {
                mg_printf(conn, "HTTP/1.1 404 Not Found\r\n");
                mg_printf(conn, "Content-Type: application/json\r\n");
                mg_printf(conn, "\r\n");
                mg_printf(conn, "{\"error\":\"Endpoint not found\"}");
            }
        }

        return true;
    }

    bool handlePost(CivetServer *server, struct mg_connection *conn) override
    {
        const struct mg_request_info *ri = mg_get_request_info(conn);
        string uri = ri->request_uri;

        mg_printf(conn, "HTTP/1.1 200 OK\r\n");
        mg_printf(conn, "Content-Type: application/json\r\n");
        mg_printf(conn, "Access-Control-Allow-Origin: *\r\n");
        mg_printf(conn, "\r\n");

        if (uri == "/api/parameters") {
            string postData = CivetServer::getPostData(conn);

            // Simple JSON parsing for amplitude and offset
            size_t amp_pos = postData.find("\"amplitude\":");
            size_t off_pos = postData.find("\"offset\":");

            if (amp_pos != string::npos) {
                size_t amp_start = postData.find(":", amp_pos) + 1;
                size_t amp_end = postData.find_first_of(",}", amp_start);
                string amp_str = postData.substr(amp_start, amp_end - amp_start);
                try {
                    double amplitude = stod(amp_str);
                    g_sine_params.amplitude.store(amplitude);
                } catch (...) {}
            }

            if (off_pos != string::npos) {
                size_t off_start = postData.find(":", off_pos) + 1;
                size_t off_end = postData.find_first_of(",}", off_start);
                string off_str = postData.substr(off_start, off_end - off_start);
                try {
                    double offset = stod(off_str);
                    g_sine_params.offset.store(offset);
                } catch (...) {}
            }

            mg_printf(conn, "{\"message\":\"Parameters updated\",\"amplitude\":%.1f,\"offset\":%.1f}",
                g_sine_params.amplitude.load(), g_sine_params.offset.load());
        } else {
            mg_printf(conn, "{\"error\":\"POST endpoint not found\"}");
        }

        return true;
    }
};

int main(int argc, char *argv[])
{
    try {
        vector<string> options = {
            "listening_ports", "8080",
            "document_root", ".",
            "enable_directory_listing", "yes",
            "num_threads", "10"
        };

        CivetServer server(options);

        if (server.getContext() == nullptr) {
            cerr << "Failed to start CivetWeb server" << endl;
            return 1;
        }

        ApiHandler apiHandler;
        server.addHandler("/", apiHandler);
        server.addHandler("/api/sinewave", apiHandler);
        server.addHandler("/api/parameters", apiHandler);
        server.addHandler("/api/status", apiHandler);

        // Start the sine wave data generation thread
        thread sineWaveThread(updateSineWaveData);
        sineWaveThread.detach();

        cout << "CivetWeb Server started successfully!" << endl;
        cout << "Server running on port 8080" << endl;
        cout << "Available endpoints:" << endl;
        cout << "  GET  /            - Main HTML interface" << endl;
        cout << "  GET  /api/sinewave - Get sine wave data (JSON, 10ms resolution)" << endl;
        cout << "  POST /api/parameters - Update amplitude and offset" << endl;
        cout << "  GET  /api/status  - Server status" << endl;
        cout << "Press Enter to stop the server..." << endl;

        cin.get();

        cout << "Stopping server..." << endl;

    } catch (const CivetException& ex) {
        cerr << "CivetServer exception: " << ex.what() << endl;
        return 1;
    } catch (const exception& ex) {
        cerr << "Exception: " << ex.what() << endl;
        return 1;
    }

    return 0;
}