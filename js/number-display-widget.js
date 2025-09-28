// Number Display Widget for showing read-only values
class NumberDisplayWidget {
    constructor(widgetSystem, waveId = null, config = {}) {
        this.widgetSystem = widgetSystem;
        this.displayValue = 0;
        this.displayName = waveId ? `Sinewave ${waveId === 'wave1' ? '1' : '2'}` : 'Number Display';
        this.waveId = waveId;
        this.paramName = 'value';
        this.isEmpty = !waveId;

        this.config = {
            title: this.displayName,
            x: config.x || 100,
            y: config.y || 100,
            width: 200,
            height: 120,
            minWidth: 180,
            minHeight: 100,
            ...config
        };

        this.createWidget();
        this.createControls();
        this.setupEventListeners();
    }

    createWidget() {
        const widgetId = `numberDisplay_${Date.now()}`;
        this.widget = this.widgetSystem.createWidget(widgetId, {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            padding: 20px;
        `;
    }

    createControls() {
        const content = this.widget.getContent();

        if (this.isEmpty) {
            // Show drop target
            const dropTarget = document.createElement('div');
            dropTarget.style.cssText = `
                width: 100%;
                height: 100%;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                text-align: center;
                color: #666;
                background: #f8f9fa;
                border: 2px dashed #ddd;
                border-radius: 8px;
            `;
            dropTarget.innerHTML = `
                <div style="font-size: 14px; margin-bottom: 5px;">Number Display</div>
                <div style="font-size: 10px;">Drop display variable here</div>
            `;
            content.appendChild(dropTarget);
        } else {
            // Show value display
            this.valueDisplay = document.createElement('div');
            this.valueDisplay.style.cssText = `
                width: 100%;
                height: 100%;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                text-align: center;
            `;

            this.nameLabel = document.createElement('div');
            this.nameLabel.style.cssText = `
                font-size: 12px;
                font-weight: bold;
                color: #0056b3;
                margin-bottom: 8px;
            `;
            this.nameLabel.textContent = this.displayName;

            this.numberLabel = document.createElement('div');
            this.numberLabel.style.cssText = `
                font-size: 24px;
                font-weight: bold;
                color: #007bff;
                font-family: monospace;
            `;
            this.numberLabel.textContent = this.displayValue.toFixed(3);

            this.valueDisplay.appendChild(this.nameLabel);
            this.valueDisplay.appendChild(this.numberLabel);
            content.appendChild(this.valueDisplay);

            // Start update loop
            this.startUpdateLoop();
        }
    }

    setupEventListeners() {
        // Setup drop target
        this.setupDropTarget();
    }

    setupDropTarget() {
        const widgetElement = this.widget.element;

        widgetElement.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            widgetElement.style.backgroundColor = '#e3f2fd';
            widgetElement.style.border = '2px solid #007bff';
        });

        widgetElement.addEventListener('dragleave', (e) => {
            if (!widgetElement.contains(e.relatedTarget)) {
                widgetElement.style.backgroundColor = '';
                widgetElement.style.border = '';
            }
        });

        widgetElement.addEventListener('drop', (e) => {
            e.preventDefault();
            widgetElement.style.backgroundColor = '';
            widgetElement.style.border = '';

            try {
                const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                if (data.type === 'variable' && data.isReadOnly) {
                    this.assignDisplayVariable(data);
                }
            } catch (error) {
                console.error('Invalid drop data:', error);
            }
        });
    }

    assignDisplayVariable(variable) {
        this.waveId = variable.waveId;
        this.paramName = variable.paramName;
        this.displayName = variable.displayName || variable.fullName;
        this.displayValue = variable.value;
        this.isEmpty = false;

        // Update widget title
        const titleElement = this.widget.header.querySelector('span');
        if (titleElement) {
            titleElement.textContent = this.displayName;
        }

        // Recreate controls
        const content = this.widget.getContent();
        content.innerHTML = '';
        this.createControls();

        console.log(`Display variable assigned: ${variable.fullName} → widget ${this.widget.id}`);
    }

    startUpdateLoop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }

        this.updateInterval = setInterval(async () => {
            try {
                const response = await fetch('/api/sinewave-values');
                const data = await response.json();

                if (data.values && data.values[this.waveId] !== undefined) {
                    this.displayValue = data.values[this.waveId];
                    if (this.numberLabel) {
                        this.numberLabel.textContent = this.displayValue.toFixed(3);
                    }
                }
            } catch (error) {
                console.error('Error updating display value:', error);
            }
        }, 100); // Update every 100ms
    }

    // Public methods
    setValue(value) {
        this.displayValue = parseFloat(value);
        if (this.numberLabel) {
            this.numberLabel.textContent = this.displayValue.toFixed(3);
        }
    }

    getValue() {
        return this.displayValue;
    }

    getDisplayInfo() {
        return {
            waveId: this.waveId,
            paramName: this.paramName,
            displayName: this.displayName,
            value: this.displayValue
        };
    }

    onDestroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        console.log(`Number display widget destroyed: ${this.displayName}`);
    }
}

// Export for use in main application
window.NumberDisplayWidget = NumberDisplayWidget;