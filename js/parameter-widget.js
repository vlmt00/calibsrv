// Parameter Control Widget for Sine Waves
class ParameterWidget {
    constructor(widgetSystem, waveId, config = {}) {
        this.widgetSystem = widgetSystem;
        this.waveId = waveId;
        this.config = {
            title: `${waveId.toUpperCase()} Parameters`,
            x: config.x || 700,
            y: config.y || 40,
            width: 320,
            height: 260,
            minWidth: 280,
            minHeight: 200,
            ...config
        };

        this.parameters = {
            amplitude: 1.0,
            offset: 0.0,
            frequency: 1.0,
            phase: 0.0,
            enabled: true
        };

        this.createWidget();
        this.createControls();
        this.loadParameters();
    }

    createWidget() {
        this.widget = this.widgetSystem.createWidget(`paramWidget_${this.waveId}`, {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            gap: 12px;
        `;
    }

    createControls() {
        const content = this.widget.getContent();

        // Wave enable/disable toggle
        const enableGroup = this.createControlGroup('Enable', 'checkbox', 'enabled', this.parameters.enabled);
        content.appendChild(enableGroup);

        // Parameter controls
        const paramConfigs = [
            { name: 'amplitude', label: 'Amplitude', min: 0.1, max: 10, step: 0.1 },
            { name: 'offset', label: 'Offset', min: -5, max: 5, step: 0.1 },
            { name: 'frequency', label: 'Frequency', min: 0.1, max: 5, step: 0.1 },
            { name: 'phase', label: 'Phase', min: 0, max: 6.28, step: 0.1 }
        ];

        paramConfigs.forEach(config => {
            const group = this.createControlGroup(
                config.label,
                'range',
                config.name,
                this.parameters[config.name],
                config
            );
            content.appendChild(group);
        });

        // Update button
        const updateBtn = document.createElement('button');
        updateBtn.textContent = 'Update Parameters';
        updateBtn.style.cssText = `
            background: #007bff;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-weight: 500;
            margin-top: 10px;
        `;
        updateBtn.addEventListener('click', () => this.updateParameters());
        updateBtn.addEventListener('mouseenter', () => updateBtn.style.background = '#0056b3');
        updateBtn.addEventListener('mouseleave', () => updateBtn.style.background = '#007bff');

        content.appendChild(updateBtn);

        // Drag target indicator
        const dragTarget = document.createElement('div');
        dragTarget.style.cssText = `
            border: 2px dashed #ccc;
            border-radius: 4px;
            padding: 10px;
            text-align: center;
            color: #666;
            margin-top: 10px;
            min-height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: #f8f9fa;
        `;
        dragTarget.textContent = 'Drop parameters here to bind';

        this.setupDropTarget(dragTarget);
        content.appendChild(dragTarget);
    }

    createControlGroup(label, type, paramName, value, config = {}) {
        const group = document.createElement('div');
        group.setAttribute('data-param', paramName);
        group.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 8px;
            border: 1px solid transparent;
            border-radius: 4px;
            transition: all 0.2s ease;
        `;

        const labelEl = document.createElement('label');
        labelEl.textContent = label + ':';
        labelEl.style.cssText = `
            font-weight: 500;
            min-width: 80px;
            cursor: pointer;
        `;

        let input;
        if (type === 'checkbox') {
            input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = value;
            input.style.cssText = 'transform: scale(1.2);';
        } else {
            const inputContainer = document.createElement('div');
            inputContainer.style.cssText = 'display: flex; align-items: center; gap: 8px; flex: 1;';

            input = document.createElement('input');
            input.type = type;
            input.value = value;
            input.min = config.min || 0;
            input.max = config.max || 100;
            input.step = config.step || 1;
            input.style.cssText = 'flex: 1;';

            const valueDisplay = document.createElement('span');
            valueDisplay.textContent = value;
            valueDisplay.style.cssText = `
                min-width: 40px;
                text-align: right;
                font-family: monospace;
                font-size: 12px;
                color: #666;
            `;

            input.addEventListener('input', () => {
                valueDisplay.textContent = input.value;
                this.parameters[paramName] = type === 'checkbox' ? input.checked : parseFloat(input.value);
                this.notifyParameterChange(paramName, parseFloat(input.value));
            });

            inputContainer.appendChild(input);
            inputContainer.appendChild(valueDisplay);

            group.appendChild(labelEl);
            group.appendChild(inputContainer);

            // Make parameters draggable for binding
            this.makeDraggable(group, paramName);

            return group;
        }

        input.addEventListener('change', () => {
            this.parameters[paramName] = type === 'checkbox' ? input.checked : parseFloat(input.value);
        });

        group.appendChild(labelEl);
        group.appendChild(input);

        return group;
    }

    makeDraggable(element, paramName) {
        element.draggable = true;
        element.style.cursor = 'grab';

        element.addEventListener('mouseenter', () => {
            element.style.borderColor = '#007bff';
            element.style.backgroundColor = '#f0f8ff';
        });

        element.addEventListener('mouseleave', () => {
            element.style.borderColor = 'transparent';
            element.style.backgroundColor = 'transparent';
        });

        element.addEventListener('dragstart', (e) => {
            element.style.cursor = 'grabbing';
            element.style.borderColor = '#28a745';
            element.style.backgroundColor = '#f0fff4';

            e.dataTransfer.setData('text/plain', JSON.stringify({
                type: 'parameter',
                waveId: this.waveId,
                paramName: paramName,
                value: this.parameters[paramName],
                fullName: `${this.waveId}.${paramName}`
            }));
            e.dataTransfer.effectAllowed = 'copy';
        });

        element.addEventListener('dragend', () => {
            element.style.cursor = 'grab';
            element.style.borderColor = 'transparent';
            element.style.backgroundColor = 'transparent';
        });
    }

    notifyParameterChange(paramName, value) {
        // Notify other widgets about parameter changes
        window.dispatchEvent(new CustomEvent('parameterChanged', {
            detail: {
                waveId: this.waveId,
                paramName: paramName,
                value: value
            }
        }));
    }

    setupDropTarget(target) {
        target.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            target.style.borderColor = '#007bff';
            target.style.background = '#e3f2fd';
        });

        target.addEventListener('dragleave', () => {
            target.style.borderColor = '#ccc';
            target.style.background = '#f8f9fa';
        });

        target.addEventListener('drop', (e) => {
            e.preventDefault();
            target.style.borderColor = '#ccc';
            target.style.background = '#f8f9fa';

            try {
                const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                if (data.type === 'parameter') {
                    this.bindParameter(data);
                    target.textContent = `Bound: ${data.waveId}.${data.paramName}`;
                }
            } catch (error) {
                console.error('Invalid drop data:', error);
            }
        });
    }

    bindParameter(sourceParam) {
        const bindingId = `${sourceParam.waveId}_${sourceParam.paramName}_to_${this.waveId}`;

        this.widgetSystem.bindParameter(bindingId, this.waveId);

        console.log(`Bound parameter ${sourceParam.waveId}.${sourceParam.paramName} to wave ${this.waveId}`);
    }

    async updateParameters() {
        try {
            const response = await fetch('/api/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wave_id: this.waveId,
                    ...this.parameters
                })
            });

            if (response.ok) {
                console.log(`Parameters updated for ${this.waveId}`);
            } else {
                console.error('Failed to update parameters');
            }
        } catch (error) {
            console.error('Error updating parameters:', error);
        }
    }

    async loadParameters() {
        try {
            const response = await fetch('/api/parameters');
            const data = await response.json();

            if (data.parameters && data.parameters[this.waveId]) {
                this.parameters = { ...this.parameters, ...data.parameters[this.waveId] };
                this.updateUI();
            }
        } catch (error) {
            console.error('Error loading parameters:', error);
        }
    }

    updateUI() {
        // Update UI elements with current parameter values
        Object.keys(this.parameters).forEach(paramName => {
            const paramGroup = this.widget.element.querySelector(`[data-param="${paramName}"]`);
            if (paramGroup) {
                const input = paramGroup.querySelector('input');
                const valueDisplay = paramGroup.querySelector('span');

                if (input) {
                    if (input.type === 'checkbox') {
                        input.checked = this.parameters[paramName];
                    } else {
                        input.value = this.parameters[paramName];
                        if (valueDisplay) {
                            valueDisplay.textContent = this.parameters[paramName];
                        }
                    }
                }
            }
        });
    }

    onDestroy() {
        console.log(`Parameter widget for ${this.waveId} destroyed`);
    }

    // Public methods
    setWaveId(newWaveId) {
        this.waveId = newWaveId;
        this.widget.header.querySelector('span').textContent = `${newWaveId.toUpperCase()} Parameters`;
        this.loadParameters();
    }

    getParameters() {
        return { ...this.parameters };
    }

    setParameter(paramName, value) {
        if (this.parameters.hasOwnProperty(paramName)) {
            this.parameters[paramName] = value;
            this.updateUI();
        }
    }
}

// Export for use in main application
window.ParameterWidget = ParameterWidget;