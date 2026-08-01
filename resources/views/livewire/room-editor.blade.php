<div x-data="roomEditor" class="flex flex-col h-screen">
    {{-- Toolbar --}}
    <div class="flex items-center gap-3 px-4 py-3 bg-white border-b border-gray-200 shadow-sm">
        <h1 class="text-lg font-semibold text-gray-800 mr-4">Éditeur de salle</h1>

        <button
            @click="addWall()"
            class="px-4 py-2 text-sm font-medium text-white bg-slate-600 rounded-lg hover:bg-slate-700 active:bg-slate-800 transition-colors"
        >
            + Mur
        </button>

        <button
            @click="addRack()"
            class="px-4 py-2 text-sm font-medium text-white bg-amber-500 rounded-lg hover:bg-amber-600 active:bg-amber-700 transition-colors"
        >
            + Rack
        </button>

        <button
            @click="removeSelected()"
            x-show="hasSelection"
            x-transition
            class="px-4 py-2 text-sm font-medium text-white bg-red-500 rounded-lg hover:bg-red-600 active:bg-red-700 transition-colors"
        >
            Supprimer
        </button>

        {{-- Info sélection --}}
        <div x-show="hasSelection" x-transition class="ml-auto flex items-center gap-2 text-sm text-gray-600">
            <span x-text="selectedType === 'wall' ? 'Mur' : 'Rack'" class="font-medium"></span>
            <span>—</span>
            <span x-text="selectedRotation + '°'"></span>
        </div>
    </div>

    {{-- Canvas --}}
    <div class="flex-1 relative overflow-hidden">
        <canvas
            x-ref="canvas"
            class="block w-full h-full"
            style="touch-action: none;"
        ></canvas>
    </div>
</div>
