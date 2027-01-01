package com.landefuse2d.app;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "LanDiscovery")
public class LanDiscovery extends Plugin {
    private static final int PORT = 41234;
    private static final String TAG = "LanDiscovery";
    private final CopyOnWriteArrayList<String> servers = new CopyOnWriteArrayList<>();
    private ScheduledExecutorService executor;
    private volatile boolean listening = false;

    @PluginMethod
    public void startScan(PluginCall call) {
        if (listening) {
            call.resolve(buildResult());
            return;
        }
        servers.clear();
        listening = true;
        executor = Executors.newScheduledThreadPool(1);
        executor.execute(this::listenLoop);
        // 3 saniye bekle, sonra sonuçları ver
        executor.schedule(() -> {
            if (listening) call.resolve(buildResult());
        }, 3, TimeUnit.SECONDS);
    }

    @PluginMethod
    public void stopScan(PluginCall call) {
        listening = false;
        if (executor != null) {
            executor.shutdownNow();
            executor = null;
        }
        call.resolve(buildResult());
    }

    @PluginMethod
    public void getResults(PluginCall call) {
        call.resolve(buildResult());
    }

    private JSObject buildResult() {
        JSObject result = new JSObject();
        JSONArray arr = new JSONArray();
        for (String s : servers) {
            try {
                arr.put(new org.json.JSONObject(s));
            } catch (Exception e) {}
        }
        result.put("servers", arr.toString());
        return result;
    }

    private void listenLoop() {
        DatagramSocket socket = null;
        try {
            socket = new DatagramSocket(null);
            socket.setReuseAddress(true);
            socket.bind(new InetSocketAddress(PORT));
            socket.setSoTimeout(2000);
            byte[] buf = new byte[2048];
            while (listening) {
                try {
                    DatagramPacket packet = new DatagramPacket(buf, buf.length);
                    socket.receive(packet);
                    String msg = new String(packet.getData(), 0, packet.getLength(), "UTF-8");
                    // sunucu IP'sini ekle
                    String senderIp = packet.getAddress().getHostAddress();
                    try {
                        org.json.JSONObject obj = new org.json.JSONObject(msg);
                        obj.put("senderIp", senderIp);
                        String enriched = obj.toString();
                        if (!servers.contains(enriched)) {
                            // eskisini kaldır (aynı id veya ip:port)
                            String id = obj.optString("id", "");
                            String ipPort = obj.optString("ip", "") + ":" + obj.optInt("port", 0);
                            for (String existing : servers) {
                                try {
                                    org.json.JSONObject eo = new org.json.JSONObject(existing);
                                    if (eo.optString("id", "").equals(id) ||
                                        (eo.optString("ip", "") + ":" + eo.optInt("port", 0)).equals(ipPort)) {
                                        servers.remove(existing);
                                    }
                                } catch (Exception e) {}
                            }
                            servers.add(enriched);
                            Log.d(TAG, "Server found: " + senderIp + " - " + msg);
                        }
                    } catch (Exception e) {
                        Log.e(TAG, "Parse error: " + e.getMessage());
                    }
                } catch (java.net.SocketTimeoutException e) {
                    // tekrar dinle
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Listen error: " + e.getMessage());
        } finally {
            if (socket != null && !socket.isClosed()) socket.close();
        }
    }
}
