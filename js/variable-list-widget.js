// Variable List Widget for displaying and managing all available parameters
class VariableListWidget {
    constructor(widgetSystem, config = {}) {
        this.widgetSystem = widgetSystem;
        this.config = {
            title: 'Variable List',
            x: 40,
            y: 480,
            width: 320,
            height: 280,
            minWidth: 280,
            minHeight: 200,
            ...config
        };

        this.variables = new Map();
        this.assignedVariables = new Set();

        this.createWidget();
        this.createVariableList();
        this.loadVariables();
        this.startUpdates();
    }

    createWidget() {
        this.widget = this.widgetSystem.createWidget('variableListWidget', {
            ...this.config,
            onDestroy: () => this.onDestroy()
        });

        this.widget.getContent().style.cssText += `
            display: flex;
            flex-direction: column;
            gap: 8px;
            font-size: 14px;
        `;
    }

    createVariableList() {
        const content = this.widget.getContent();

        // Header removed as requested

        // Variables container
        this.variablesContainer = document.createElement('div');
        this.variablesContainer.style.cssText = `
            flex: 1;
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            padding: 8px;
            background: #fafafa;
            overflow-y: auto;
            max-height: 200px;
        `;
        content.appendChild(this.variablesContainer);

        // Refresh button
        const refreshBtn = document.createElement('button');
        refreshBtn.textContent = 'Refresh Variables';
        refreshBtn.style.cssText = `
            background: #007bff;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
        `;
        refreshBtn.addEventListener('click', () => this.loadVariables());
        content.appendChild(refreshBtn);
    }

    async loadVariables() {
        try {
            const [paramsResponse, valuesResponse] = await Promise.all([
                fetch('/api/parameters'),
                fetch('/api/sinewave-values')
            ]);

            const paramsData = await paramsResponse.json();
            const valuesData = await valuesResponse.json();

            this.variables.clear();

            // Add editable parameters
            if (paramsData.parameters) {
                for (const [waveId, params] of Object.entries(paramsData.parameters)) {
                    for (const [paramName, value] of Object.entries(params)) {
                        if (paramName !== 'enabled') {
                            const variableKey = `${waveId}.${paramName}`;
                            this.variables.set(variableKey, {
                                waveId: waveId,
                                paramName: paramName,
                                value: value,
                                fullName: variableKey,
                                isReadOnly: false
                            });
                        }
                    }
                }
            }

            // Add display-only sinewave values
            if (valuesData.values) {
                for (const [waveId, value] of Object.entries(valuesData.values)) {
                    const variableKey = `${waveId}.value`;
                    this.variables.set(variableKey, {
                        waveId: waveId,
                        paramName: 'value',
                        value: value,
                        fullName: variableKey,
                        displayName: `Sinewave ${waveId === 'wave1' ? '1' : '2'}`,
                        isReadOnly: true
                    });
                }
            }

            this.updateVariableDisplay();
        } catch (error) {
            console.error('Error loading variables:', error);
        }
    }

    updateVariableDisplay() {
        this.variablesContainer.innerHTML = '';

        if (this.variables.size === 0) {
            this.variablesContainer.innerHTML = `
                <div style="text-align: center; color: #666; padding: 20px;">
                    No variables available
                </div>
            `;
            return;
        }

        for (const [variableKey, variable] of this.variables) {
            const item = document.createElement('div');
            const isReadOnly = variable.isReadOnly;
            const borderColor = isReadOnly ? '#007bff' : '#ddd';
            const backgroundColor = isReadOnly ? '#f0f8ff' : 'white';

            item.style.cssText = `
                background: ${backgroundColor};
                border: 1px solid ${borderColor};
                border-radius: 4px;
                padding: 8px;
                margin-bottom: 4px;
                cursor: grab;
                transition: all 0.2s ease;
                display: flex;
                justify-content: space-between;
                align-items: center;
            `;

            const displayName = variable.displayName || `${variable.waveId}.${variable.paramName}`;
            const nameColor = isReadOnly ? '#0056b3' : 'black';
            const valueColor = isReadOnly ? '#0056b3' : '#666';

            item.innerHTML = `
                <div>
                    <strong style="color: ${nameColor};">${displayName}</strong><br>
                    <small style="color: ${valueColor};">Value: ${typeof variable.value === 'number' ? variable.value.toFixed(2) : variable.value}</small>
                </div>
                <div style="font-size: 12px; color: ${isReadOnly ? '#0056b3' : '#007bff'};">
                    ${isReadOnly ? 'Display Only' : (this.assignedVariables.has(variableKey) ? 'Assigned' : 'Available')}
                </div>
            `;

            // Make draggable
            this.makeVariableDraggable(item, variable);

            // Visual feedback
            item.addEventListener('mouseenter', () => {
                item.style.borderColor = '#007bff';
                item.style.backgroundColor = '#f0f8ff';
            });

            item.addEventListener('mouseleave', () => {
                item.style.borderColor = '#ddd';
                item.style.backgroundColor = 'white';
            });

            this.variablesContainer.appendChild(item);
        }
    }

    makeVariableDraggable(element, variable) {
        element.draggable = true;

        element.addEventListener('dragstart', (e) => {
            element.style.cursor = 'grabbing';
            element.style.borderColor = '#28a745';
            element.style.backgroundColor = '#f0fff4';

            e.dataTransfer.setData('text/plain', JSON.stringify({
                type: 'variable',
                waveId: variable.waveId,
                paramName: variable.paramName,
                value: variable.value,
                fullName: variable.fullName,
                displayName: variable.displayName,
                isReadOnly: variable.isReadOnly
            }));
            e.dataTransfer.effectAllowed = 'copy';
        });

        element.addEventListener('dragend', () => {
            element.style.cursor = 'grab';
            element.style.borderColor = '#ddd';
            element.style.backgroundColor = 'white';
        });
    }

    markVariableAsAssigned(variableKey) {
        this.assignedVariables.add(variableKey);
        this.updateVariableDisplay();
    }

    markVariableAsUnassigned(variableKey) {
        this.assignedVariables.delete(variableKey);
        this.updateVariableDisplay();
    }

    startUpdates() {
        // Refresh variables periodically
        this.updateInterval = setInterval(() => {
            this.loadVariables();
        }, 2000);
    }

    onDestroy() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
    }

    // Public methods
    getVariables() {
        return new Map(this.variables);
    }

    getAssignedVariables() {
        return new Set(this.assignedVariables);
    }
}

// Export for use in main application
window.VariableListWidget = VariableListWidget;