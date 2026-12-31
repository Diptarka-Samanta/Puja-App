package org.pandalhopper.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;

/**
 * Android companion for the production HTTPS web app.
 * It deliberately uses a real browser, not an embedded WebView, so account
 * cookies, OAuth, HTTPS geolocation and photo selection remain browser-managed.
 */
public final class MainActivity extends Activity {
    private static final Uri APP_URL = Uri.parse("https://diptarka-samanta.github.io/Puja-App/");
    private TextView message;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(25), dp(25), dp(25), dp(25));
        root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Color.rgb(13, 22, 47), Color.rgb(62, 22, 43)}));
        // Keep launcher content clear of system bars, including Android 15.
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            int base = dp(25);
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(base + bars.left, base + bars.top, base + bars.right, base + bars.bottom);
            } else {
                view.setPadding(base + insets.getSystemWindowInsetLeft(), base + insets.getSystemWindowInsetTop(),
                        base + insets.getSystemWindowInsetRight(), base + insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.app_logo);
        logo.setContentDescription(getString(R.string.app_name));
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        root.addView(logo, new LinearLayout.LayoutParams(dp(110), dp(110)));

        TextView title = text(28, Color.rgb(255, 215, 132), true);
        title.setText(R.string.app_name);
        root.addView(title, wrap());
        TextView subtitle = text(16, Color.WHITE, true);
        subtitle.setText(R.string.subtitle);
        root.addView(subtitle, wrap());
        message = text(14, Color.rgb(244, 225, 200), false);
        message.setText(R.string.description);
        LinearLayout.LayoutParams messageParams = wrap();
        messageParams.topMargin = dp(18);
        messageParams.bottomMargin = dp(22);
        root.addView(message, messageParams);

        Button open = new Button(this);
        open.setText(R.string.open_app);
        open.setAllCaps(false);
        open.setTextColor(Color.WHITE);
        open.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        GradientDrawable buttonBackground = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.rgb(147, 25, 65), Color.rgb(192, 53, 38)});
        buttonBackground.setCornerRadius(dp(14));
        buttonBackground.setStroke(dp(1), Color.rgb(237, 192, 109));
        open.setBackground(buttonBackground);
        open.setMinHeight(dp(52));
        root.addView(open, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(52)));
        open.setOnClickListener(v -> openWebsite());
        setContentView(root);
        root.requestApplyInsets();

        // The back button returns to this native launcher instead of reopening in a loop.
        if (savedInstanceState == null) open.post(this::openWebsite);
    }

    private void openWebsite() {
        message.setText(R.string.description);
        try {
            String provider = CustomTabsClient.getPackageName(this, null);
            if (provider != null) {
                CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                        .setToolbarColor(Color.rgb(121, 24, 52)).build();
                CustomTabsIntent tabs = new CustomTabsIntent.Builder()
                        .setDefaultColorSchemeParams(colors)
                        .setShowTitle(true)
                        .setUrlBarHidingEnabled(true)
                        .build();
                tabs.intent.setPackage(provider);
                tabs.launchUrl(this, APP_URL);
                return;
            }
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // A browser may be disabled between discovery and launch; try HTTPS fallback.
        }
        try {
            Intent browser = new Intent(Intent.ACTION_VIEW, APP_URL);
            browser.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(browser);
        } catch (ActivityNotFoundException | SecurityException ignored) {
            message.setText(R.string.no_browser);
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setGravity(Gravity.CENTER);
        if (bold) view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return view;
    }

    private LinearLayout.LayoutParams wrap() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
    }
}
