CXX = g++
CXXFLAGS = -std=c++17 -Wall -Wextra -O2 -DNO_SSL
CFLAGS = -DNO_SSL
LDFLAGS = -lpthread -ldl

TARGET = calibsrv
SOURCES = main.cpp CivetServer.cpp civetweb.c

OBJECTS = $(SOURCES:.cpp=.o)
OBJECTS := $(OBJECTS:.c=.o)

.PHONY: all clean

all: $(TARGET)

$(TARGET): $(OBJECTS)
	$(CXX) $(OBJECTS) -o $(TARGET) $(LDFLAGS)

%.o: %.cpp
	$(CXX) $(CXXFLAGS) -c $< -o $@

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -f $(OBJECTS) $(TARGET)

run: $(TARGET)
	./$(TARGET)

install: $(TARGET)
	cp $(TARGET) /usr/local/bin/

.PHONY: test
test: $(TARGET)
	@echo "Starting server test..."
	@./$(TARGET) &
	@sleep 2
	@echo "Testing endpoints..."
	@curl -s http://localhost:8080/api/status || echo "Test failed"
	@curl -s http://localhost:8080/api/info || echo "Test failed"
	@curl -s http://localhost:8080/api/data || echo "Test failed"
	@echo "Test completed"