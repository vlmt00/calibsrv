// Single Parameter Widget for individual parameter control
class SingleParameterWidget {
    constructor(widgetSystem, waveId = null, paramName = null, config = {}) {
        this.widgetSystem = widgetSystem;
        this.waveId = waveId;
        this.paramName = paramName;
        this.value = 0;
        this.bindingTargets = new Set();
        this.isEmpty = !waveId || !paramName;

        // Parameter configurations
        const paramConfigs = {
            amplitude: { label: 'Amplitude', min: 0.1, max: 10, step: 0.1, default: 1.0 },
            offset: { label: 'Offset', min: -5, max: 5, step: 0.1, default: 0.0 },
            frequency: { label: 'Frequency', min: 0.1, max: 5, step: 0.1, default: 1.0 },
            phase: { label: 'Phase', min: 0, max: 6.28, step: 0.1, default: 0.0 }
        };

        this.paramConfig = paramConfigs[paramName] || { label: paramName || 'Empty', min: 0, max: 10, step: 0.1, default: 0 };

        this.config = {
            title: this.isEmpty ? 'Empty Parameter Widget' : `${this.paramConfig.label} (${waveId})`,
            x: config.x || 100,
            y: config.y || 100,
            width: 280,
            height: this.isEmpty ? 120 : 140,
            minWidth: 250,
            minHeight: this.isEmpty ? 100 : 120,
            ...config
        };

        this.value = this.paramConfig.default;

        this.createWidget();
        this.createControls();
        if (!this.isEmpty) {
            this.loadValue();
        }
        this.setupEventListeners();
    }

    createWidget() {
        const widgetId = this.isEmpty ? `singleParam_empty_${Date.now()}` : `singleParam_${this.waveId}_${this.paramName}`;
        this.widget = this.widgetSystem.createWidget(widgetId, {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            gap: 15px;
            padding: 20px;
        `;
    }

    createControls() {
        const content = this.widget.getContent();

        if (this.isEmpty) {
            // Empty widget - no content displayed
            return;
        }

        // Main value control
        const valueGroup = document.createElement('div');
        valueGroup.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;

        // Slider
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = this.paramConfig.min;
        slider.max = this.paramConfig.max;
        slider.step = this.paramConfig.step;
        slider.value = this.value;
        slider.style.cssText = `
            width: 100%;
            height: 8px;
            border-radius: 4px;
            background: #ddd;
            outline: none;
            cursor: pointer;
        `;

        // Value display and input
        const valueDisplay = document.createElement('div');
        valueDisplay.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
        `;

        const valueInput = document.createElement('input');
        valueInput.type = 'number';
        valueInput.min = this.paramConfig.min;
        valueInput.max = this.paramConfig.max;
        valueInput.step = this.paramConfig.step;
        valueInput.value = this.value;
        valueInput.style.cssText = `
            width: 80px;
            padding: 4px 8px;
            border: 1px solid #ccc;
            border-radius: 4px;
            text-align: center;
            font-family: monospace;
        `;

        const valueLabel = document.createElement('span');
        valueLabel.textContent = `${this.value}`;
        valueLabel.style.cssText = `
            font-size: 18px;
            font-weight: bold;
            color: #007bff;
            font-family: monospace;
            min-width: 60px;
            text-align: center;
        `;

        valueDisplay.appendChild(valueInput);
        valueDisplay.appendChild(valueLabel);

        // Update handlers
        const updateValue = (newValue) => {
            this.value = parseFloat(newValue);
            slider.value = this.value;
            valueInput.value = this.value;
            valueLabel.textContent = this.value.toFixed(1);
            this.updateServer();
            this.notifyBindings();
        };

        slider.addEventListener('input', (e) => updateValue(e.target.value));
        valueInput.addEventListener('change', (e) => updateValue(e.target.value));

        valueGroup.appendChild(slider);
        valueGroup.appendChild(valueDisplay);

        // Make widget draggable for parameter binding
        this.makeParameterDraggable();

        content.appendChild(valueGroup);

        // Store references
        this.slider = slider;
        this.valueInput = valueInput;
        this.valueLabel = valueLabel;
    }

    makeParameterDraggable() {
        const header = this.widget.header;
        header.draggable = true;

        header.addEventListener('dragstart', (e) => {
            // Prevent widget dragging, enable parameter dragging
            e.stopPropagation();

            header.style.backgroundColor = '#e3f2fd';

            e.dataTransfer.setData('text/plain', JSON.stringify({
                type: 'single_parameter',
                waveId: this.waveId,
                paramName: this.paramName,
                value: this.value,
                fullName: `${this.waveId}.${this.paramName}`,
                widgetId: this.widget.id
            }));
            e.dataTransfer.effectAllowed = 'copy';
        });

        header.addEventListener('dragend', () => {
            header.style.backgroundColor = '';
        });

        // Visual feedback
        header.addEventListener('mouseenter', () => {
            if (!this.widgetSystem.draggedWidget) {
                header.style.backgroundColor = '#f0f8ff';
                header.style.cursor = 'grab';
            }
        });

        header.addEventListener('mouseleave', () => {
            if (!this.widgetSystem.draggedWidget) {
                header.style.backgroundColor = '';
                header.style.cursor = 'move';
            }
        });
    }

    async updateServer() {
        try {
            await fetch('/api/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wave_id: this.waveId,
                    [this.paramName]: this.value
                })
            });
        } catch (error) {
            console.error('Error updating server:', error);
        }
    }

    async loadValue() {
        try {
            const response = await fetch('/api/parameters');
            const data = await response.json();

            if (data.parameters && data.parameters[this.waveId] &&
                data.parameters[this.waveId][this.paramName] !== undefined) {
                this.value = data.parameters[this.waveId][this.paramName];
                this.updateUI();
            }
        } catch (error) {
            console.error('Error loading parameter value:', error);
        }
    }

    updateUI() {
        if (this.slider) this.slider.value = this.value;
        if (this.valueInput) this.valueInput.value = this.value;
        if (this.valueLabel) this.valueLabel.textContent = this.value.toFixed(1);
    }

    notifyBindings() {
        // Notify bound parameters
        this.bindingTargets.forEach(targetId => {
            window.dispatchEvent(new CustomEvent('parameterBinding', {
                detail: {
                    sourceWave: this.waveId,
                    sourceParam: this.paramName,
                    targetId: targetId,
                    value: this.value
                }
            }));
        });
    }

    addBinding(targetId) {
        this.bindingTargets.add(targetId);
    }

    removeBinding(targetId) {
        this.bindingTargets.delete(targetId);
    }

    setupEventListeners() {
        // Listen for parameter binding events
        window.addEventListener('parameterBinding', (e) => {
            const { sourceWave, sourceParam, targetId, value } = e.detail;
            const myTargetId = `${this.waveId}.${this.paramName}`;

            if (this.bindingTargets.has(targetId) || targetId === myTargetId) {
                // This parameter is bound to the changed parameter
                this.value = value;
                this.updateUI();
                this.updateServer();
            }
        });

        // Listen for parameter changes from other widgets
        window.addEventListener('parameterChanged', (e) => {
            const { waveId, paramName, value } = e.detail;
            if (waveId === this.waveId && paramName === this.paramName) {
                this.value = value;
                this.updateUI();
            }
        });

        // Setup drop target for binding
        this.setupDropTarget();
    }

    setupDropTarget() {
        // Make the entire widget element a drop target
        const widgetElement = this.widget.element;

        widgetElement.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            widgetElement.style.backgroundColor = '#e3f2fd';
            widgetElement.style.border = '2px solid #007bff';
        });

        widgetElement.addEventListener('dragleave', (e) => {
            // Only reset if we're actually leaving the widget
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
                if (data.type === 'parameter' || data.type === 'single_parameter') {
                    this.createBinding(data);
                } else if (data.type === 'variable' && !data.isReadOnly) {
                    this.assignVariable(data);
                }
            } catch (error) {
                console.error('Invalid drop data:', error);
            }
        });
    }

    createBinding(sourceParam) {
        const bindingId = `${sourceParam.waveId}_${sourceParam.paramName}_to_${this.waveId}_${this.paramName}`;
        const targetId = `${this.waveId}.${this.paramName}`;

        // Add the binding locally
        this.addBinding(sourceParam.fullName || `${sourceParam.waveId}.${sourceParam.paramName}`);

        // Notify the system about the binding
        window.dispatchEvent(new CustomEvent('bindingCreated', {
            detail: {
                bindingId: bindingId,
                source: sourceParam,
                target: {
                    waveId: this.waveId,
                    paramName: this.paramName,
                    fullName: targetId
                }
            }
        }));

        console.log(`Binding created: ${sourceParam.fullName || sourceParam.waveId + '.' + sourceParam.paramName} → ${targetId}`);
    }

    assignVariable(variable) {
        // Overwrite the current assignment
        this.waveId = variable.waveId;
        this.paramName = variable.paramName;
        this.value = variable.value;
        this.isEmpty = false;

        // Update parameter config
        const paramConfigs = {
            amplitude: { label: 'Amplitude', min: 0.1, max: 10, step: 0.1, default: 1.0 },
            offset: { label: 'Offset', min: -5, max: 5, step: 0.1, default: 0.0 },
            frequency: { label: 'Frequency', min: 0.1, max: 5, step: 0.1, default: 1.0 },
            phase: { label: 'Phase', min: 0, max: 6.28, step: 0.1, default: 0.0 }
        };
        this.paramConfig = paramConfigs[this.paramName] || { label: this.paramName, min: 0, max: 10, step: 0.1, default: 0 };

        // Update widget title
        const titleElement = this.widget.header.querySelector('span');
        if (titleElement) {
            titleElement.textContent = `${this.paramConfig.label} (${this.waveId})`;
        }

        // Recreate controls
        const content = this.widget.getContent();
        content.innerHTML = '';
        this.createControls();

        // Update UI
        this.updateUI();
        this.updateServer();

        // Clear existing bindings
        this.bindingTargets.clear();

        // Notify about assignment
        window.dispatchEvent(new CustomEvent('variableAssigned', {
            detail: {
                widgetId: this.widget.id,
                variable: variable,
                previousAssignment: null
            }
        }));

        console.log(`Variable assigned: ${variable.fullName} → widget ${this.widget.id}`);
    }

    // Public methods
    setValue(value) {
        this.value = parseFloat(value);
        this.updateUI();
        this.updateServer();
        this.notifyBindings();
    }

    getValue() {
        return this.value;
    }

    getParameterInfo() {
        return {
            waveId: this.waveId,
            paramName: this.paramName,
            value: this.value,
            bindingTargets: Array.from(this.bindingTargets)
        };
    }

    onDestroy() {
        console.log(`Single parameter widget destroyed: ${this.waveId}.${this.paramName}`);
    }
}

// Export for use in main application
window.SingleParameterWidget = SingleParameterWidget;