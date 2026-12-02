package cn.gaokao.chemistry;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class ReviewJournal {
    private final SharedPreferences events;

    ReviewJournal(Context context) {
        events = context.getSharedPreferences("review-events", Context.MODE_PRIVATE);
    }

    @JavascriptInterface public String read() {
        return new JSONObject(events.getAll()).toString();
    }

    @JavascriptInterface public boolean put(String id, String value) {
        return events.edit().putString(id, value).commit();
    }

    @JavascriptInterface public boolean remove(String ids) throws JSONException {
        JSONArray expired = new JSONArray(ids);
        SharedPreferences.Editor edit = events.edit();
        for (int i = 0; i < expired.length(); i++) edit.remove(expired.getString(i));
        return edit.commit();
    }
}
