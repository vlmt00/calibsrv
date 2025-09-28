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

struct SineWaveData {
    atomic<double> amplitude{1.0};
    atomic<double> offset{0.0};
    atomic<double> frequency{1.0};
    atomic<double> phase{0.0};
    atomic<bool> enabled{true};
    mutable mutex data_mutex;
    vector<pair<double, double>> data_points;
    string name;
    string id;

    SineWaveData(const string& wave_name, const string& wave_id)
        : name(wave_name), id(wave_id) {}
};

struct GlobalParams {
    chrono::steady_clock::time_point start_time;
    mutable mutex params_mutex;
    map<string, shared_ptr<SineWaveData>> sine_waves;
    map<string, string> parameter_bindings; // parameter_id -> target_wave_id

    GlobalParams() {
        start_time = chrono::steady_clock::now();

        // Initialize default sine waves
        sine_waves["wave1"] = make_shared<SineWaveData>("Sine Wave 1", "wave1");
        sine_waves["wave2"] = make_shared<SineWaveData>("Sine Wave 2", "wave2");
        sine_waves["wave2"]->amplitude = 0.5;
        sine_waves["wave2"]->offset = 1.0;
        sine_waves["wave2"]->frequency = 2.0;
    }
};

GlobalParams g_params;

void updateSineWaveData() {
    while (true) {
        auto current_time = chrono::steady_clock::now();
        auto elapsed = chrono::duration_cast<chrono::milliseconds>(current_time - g_params.start_time).count();
        double time_sec = elapsed / 1000.0;

        // Update all sine waves
        for (auto& [wave_id, wave_data] : g_params.sine_waves) {
            if (!wave_data->enabled.load()) continue;

            double amplitude = wave_data->amplitude.load();
            double offset = wave_data->offset.load();
            double frequency = wave_data->frequency.load();
            double phase = wave_data->phase.load();

            double value = amplitude * sin(2 * M_PI * frequency * time_sec + phase) + offset;

            {
                lock_guard<mutex> lock(wave_data->data_mutex);
                wave_data->data_points.push_back({time_sec, value});

                // Keep only last 1000 points (10 seconds at 10ms intervals)
                if (wave_data->data_points.size() > 1000) {
                    wave_data->data_points.erase(wave_data->data_points.begin());
                }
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
        } else if (uri.find("/js/") == 0) {
            // Serve JavaScript files
            string filename = uri.substr(1); // Remove leading slash
            mg_send_file(conn, filename.c_str());
        } else {
            // JSON endpoints
            mg_printf(conn, "HTTP/1.1 200 OK\r\n");
            mg_printf(conn, "Content-Type: application/json; charset=UTF-8\r\n");
            mg_printf(conn, "Access-Control-Allow-Origin: *\r\n");
            mg_printf(conn, "\r\n");

            if (uri == "/api/sinewave") {
                mg_printf(conn, "{\"waves\":{");
                bool first_wave = true;
                for (auto& [wave_id, wave_data] : g_params.sine_waves) {
                    if (!first_wave) mg_printf(conn, ",");
                    first_wave = false;

                    lock_guard<mutex> lock(wave_data->data_mutex);
                    mg_printf(conn, "\"%s\":{\"name\":\"%s\",\"enabled\":%s,\"points\":[",
                        wave_id.c_str(), wave_data->name.c_str(),
                        wave_data->enabled.load() ? "true" : "false");

                    for (size_t i = 0; i < wave_data->data_points.size(); ++i) {
                        if (i > 0) mg_printf(conn, ",");
                        mg_printf(conn, "{\"time\":%.3f,\"value\":%.6f}",
                            wave_data->data_points[i].first,
                            wave_data->data_points[i].second);
                    }
                    mg_printf(conn, "]}");
                }
                mg_printf(conn, "}}");
            } else if (uri == "/api/parameters") {
                mg_printf(conn, "{\"parameters\":{");
                bool first_param = true;
                for (auto& [wave_id, wave_data] : g_params.sine_waves) {
                    if (!first_param) mg_printf(conn, ",");
                    first_param = false;

                    mg_printf(conn, "\"%s\":{\"amplitude\":%.2f,\"offset\":%.2f,\"frequency\":%.2f,\"phase\":%.2f,\"enabled\":%s}",
                        wave_id.c_str(),
                        wave_data->amplitude.load(),
                        wave_data->offset.load(),
                        wave_data->frequency.load(),
                        wave_data->phase.load(),
                        wave_data->enabled.load() ? "true" : "false");
                }
                mg_printf(conn, "},\"bindings\":{");

                lock_guard<mutex> lock(g_params.params_mutex);
                bool first_binding = true;
                for (auto& [param_id, target_wave] : g_params.parameter_bindings) {
                    if (!first_binding) mg_printf(conn, ",");
                    first_binding = false;
                    mg_printf(conn, "\"%s\":\"%s\"", param_id.c_str(), target_wave.c_str());
                }
                mg_printf(conn, "}}");
            } else if (uri == "/api/status") {
                mg_printf(conn, "{\"status\":\"running\",\"message\":\"Server is operational\"}");
            } else if (uri == "/api/sinewave-values") {
                auto current_time = chrono::steady_clock::now();
                auto elapsed = chrono::duration_cast<chrono::milliseconds>(current_time - g_params.start_time).count();
                double time_sec = elapsed / 1000.0;

                mg_printf(conn, "{\"values\":{");
                bool first_wave = true;
                for (auto& [wave_id, wave_data] : g_params.sine_waves) {
                    if (!first_wave) mg_printf(conn, ",");
                    first_wave = false;

                    double amplitude = wave_data->amplitude.load();
                    double offset = wave_data->offset.load();
                    double frequency = wave_data->frequency.load();
                    double phase = wave_data->phase.load();
                    double current_value = amplitude * sin(2 * M_PI * frequency * time_sec + phase) + offset;

                    mg_printf(conn, "\"%s\":%.6f", wave_id.c_str(), current_value);
                }
                mg_printf(conn, "}}");
            } else {
                mg_printf(conn, "HTTP/1.1 404 Not Found\r\n");
                mg_printf(conn, "Content-Type: application/json; charset=UTF-8\r\n");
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
        mg_printf(conn, "Content-Type: application/json; charset=UTF-8\r\n");
        mg_printf(conn, "Access-Control-Allow-Origin: *\r\n");
        mg_printf(conn, "\r\n");

        if (uri == "/api/update") {
            string postData = CivetServer::getPostData(conn);

            // Parse JSON for wave updates
            size_t wave_pos = postData.find("\"wave_id\":");
            if (wave_pos != string::npos) {
                size_t wave_start = postData.find("\"", wave_pos + 10) + 1;
                size_t wave_end = postData.find("\"", wave_start);
                string wave_id = postData.substr(wave_start, wave_end - wave_start);

                auto wave_it = g_params.sine_waves.find(wave_id);
                if (wave_it != g_params.sine_waves.end()) {
                    auto& wave_data = wave_it->second;

                    // Update parameters
                    auto updateParam = [&](const string& param_name, auto& atomic_var) {
                        size_t pos = postData.find("\"" + param_name + "\":");
                        if (pos != string::npos) {
                            size_t start = postData.find(":", pos) + 1;
                            size_t end = postData.find_first_of(",}", start);
                            try {
                                double value = stod(postData.substr(start, end - start));
                                atomic_var.store(value);
                            } catch (...) {}
                        }
                    };

                    updateParam("amplitude", wave_data->amplitude);
                    updateParam("offset", wave_data->offset);
                    updateParam("frequency", wave_data->frequency);
                    updateParam("phase", wave_data->phase);

                    // Update enabled state
                    size_t enabled_pos = postData.find("\"enabled\":");
                    if (enabled_pos != string::npos) {
                        size_t enabled_start = postData.find(":", enabled_pos) + 1;
                        bool enabled = postData.find("true", enabled_start) < postData.find("false", enabled_start);
                        wave_data->enabled.store(enabled);
                    }

                    mg_printf(conn, "{\"message\":\"Wave %s updated successfully\"}", wave_id.c_str());
                } else {
                    mg_printf(conn, "{\"error\":\"Wave not found\"}");
                }
            } else {
                mg_printf(conn, "{\"error\":\"Invalid request format\"}");
            }
        } else if (uri == "/api/bind") {
            string postData = CivetServer::getPostData(conn);

            size_t param_pos = postData.find("\"parameter_id\":");
            size_t target_pos = postData.find("\"target_wave\":");

            if (param_pos != string::npos && target_pos != string::npos) {
                size_t param_start = postData.find("\"", param_pos + 15) + 1;
                size_t param_end = postData.find("\"", param_start);
                string param_id = postData.substr(param_start, param_end - param_start);

                size_t target_start = postData.find("\"", target_pos + 14) + 1;
                size_t target_end = postData.find("\"", target_start);
                string target_wave = postData.substr(target_start, target_end - target_start);

                {
                    lock_guard<mutex> lock(g_params.params_mutex);
                    g_params.parameter_bindings[param_id] = target_wave;
                }

                mg_printf(conn, "{\"message\":\"Parameter %s bound to %s\"}", param_id.c_str(), target_wave.c_str());
            } else {
                mg_printf(conn, "{\"error\":\"Invalid binding request\"}");
            }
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
            "listening_ports", "8081",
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
        server.addHandler("/api/update", apiHandler);
        server.addHandler("/api/bind", apiHandler);
        server.addHandler("/api/status", apiHandler);
        server.addHandler("/api/sinewave-values", apiHandler);

        // Start the sine wave data generation thread
        thread sineWaveThread(updateSineWaveData);
        sineWaveThread.detach();

        cout << "CivetWeb Server started successfully!" << endl;
        cout << "Server running on port 8081" << endl;
        cout << "Available endpoints:" << endl;
        cout << "  GET  /            - Main HTML interface" << endl;
        cout << "  GET  /api/sinewave - Get sine wave data (JSON, 10ms resolution)" << endl;
        cout << "  POST /api/update  - Update wave parameters" << endl;
        cout << "  POST /api/bind    - Create parameter bindings" << endl;
        cout << "  GET  /api/parameters - Get all parameters" << endl;
        cout << "  GET  /api/status  - Server status" << endl;
        cout << "Access: http://localhost:8081" << endl;
        cout << "Press Ctrl+C to stop the server" << endl;

        // Keep server running
        while (true) {
            this_thread::sleep_for(chrono::seconds(1));
        }

    } catch (const CivetException& ex) {
        cerr << "CivetServer exception: " << ex.what() << endl;
        return 1;
    } catch (const exception& ex) {
        cerr << "Exception: " << ex.what() << endl;
        return 1;
    }

    return 0;
}