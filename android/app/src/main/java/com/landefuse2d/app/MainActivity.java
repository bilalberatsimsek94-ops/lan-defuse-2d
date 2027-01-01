package com.landefuse2d.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LanDiscovery.class);
        super.onCreate(savedInstanceState);
    }
}
