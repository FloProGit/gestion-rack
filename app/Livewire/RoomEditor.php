<?php

namespace App\Livewire;

use Livewire\Component;

class RoomEditor extends Component
{
    public function render()
    {
        return view('livewire.room-editor')
            ->layout('layouts.app');
    }
}
