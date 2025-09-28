// Chart Widget for Multiple Sine Waves
class ChartWidget {
    constructor(widgetSystem, config = {}) {
        this.widgetSystem = widgetSystem;
        this.config = {
            title: 'Multi-Wave Chart',
            x: 40,
            y: 40,
            width: 600,
            height: 400,
            minWidth: 400,
            minHeight: 300,
            ...config
        };

        this.chart = null;
        this.datasets = new Map();
        this.colors = [
            'rgb(75, 192, 192)',
            'rgb(255, 99, 132)',
            'rgb(54, 162, 235)',
            'rgb(255, 205, 86)',
            'rgb(153, 102, 255)'
        ];

        this.createWidget();
        this.initChart();
        this.startDataUpdates();
    }

    createWidget() {
        this.widget = this.widgetSystem.createWidget('chartWidget', {
            ...this.config,
            onMoved: () => this.onMoved(),
            onResized: () => this.onResized(),
            onDestroy: () => this.onDestroy()
        });

        // Create canvas for chart
        const canvas = document.createElement('canvas');
        canvas.id = 'multiChart';
        canvas.style.cssText = 'width: 100% !important; height: 100% !important;';

        this.widget.getContent().appendChild(canvas);
    }

    initChart() {
        const ctx = document.getElementById('multiChart').getContext('2d');

        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                datasets: []
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        type: 'linear',
                        position: 'bottom',
                        title: { display: true, text: 'Time (seconds)' },
                        min: 0,
                        max: 10
                    },
                    y: {
                        title: { display: true, text: 'Amplitude' },
                        beginAtZero: false
                    }
                },
                animation: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    }

    updateChart(waveData) {
        if (!this.chart) return;

        // Clear existing datasets
        this.chart.data.datasets = [];

        let colorIndex = 0;
        for (const [waveId, wave] of Object.entries(waveData.waves)) {
            if (!wave.enabled || !wave.points || wave.points.length === 0) continue;

            // Get latest time for window calculation
            const latestTime = wave.points[wave.points.length - 1]?.time || 0;
            const timeWindowStart = latestTime - 10;

            // Filter and map data points
            const filteredPoints = wave.points.filter(point => point.time >= timeWindowStart);
            const chartData = filteredPoints.map(point => ({
                x: point.time - timeWindowStart,
                y: point.value
            }));

            const color = this.colors[colorIndex % this.colors.length];

            this.chart.data.datasets.push({
                label: wave.name,
                data: chartData,
                borderColor: color,
                backgroundColor: color.replace('rgb', 'rgba').replace(')', ', 0.1)'),
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 3,
                borderWidth: 2
            });

            colorIndex++;
        }

        this.chart.update('none');
    }

    startDataUpdates() {
        this.updateInterval = setInterval(() => {
            fetch('/api/sinewave')
                .then(response => response.json())
                .then(data => {
                    this.updateChart(data);
                })
                .catch(error => {
                    console.error('Error fetching wave data:', error);
                });
        }, 500);
    }

    onMoved() {
        // Chart position changed, trigger resize to recalculate
        setTimeout(() => {
            if (this.chart) {
                this.chart.resize();
            }
        }, 100);
    }

    onResized() {
        // Chart size changed, resize chart
        setTimeout(() => {
            if (this.chart) {
                this.chart.resize();
            }
        }, 100);
    }

    onDestroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        if (this.chart) {
            this.chart.destroy();
        }
    }

    // Public methods
    setVisible(visible) {
        this.widget.element.style.display = visible ? 'block' : 'none';
    }

    setWaveVisibility(waveId, visible) {
        // This could be extended to show/hide specific waves
        console.log(`Setting wave ${waveId} visibility to ${visible}`);
    }
}

// Export for use in main application
window.ChartWidget = ChartWidget;