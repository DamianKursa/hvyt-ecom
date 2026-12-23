<?php
/**
 * Plugin Name: Hvyt – jednorazowa rejestracja tekstów e-mail w WPML
 * Description: Narzędzia → Hvyt – e-maile WPML. Bez automatycznego zapisu.
 */

namespace Hvyt\EmailStrings;

defined( 'ABSPATH' ) || exit;

add_action( 'admin_menu', static function () {
    add_management_page( 'Hvyt – e-maile WPML', 'Hvyt – e-maile WPML', 'manage_options', 'hvyt-email-strings', __NAMESPACE__ . '\\render' );
} );

function fields() {
    $options = array(
        'blogname'                    => array( '' ),
        'woocommerce_email_footer_text' => array( '' ),
        'woocommerce_email_from_name' => array( '' ),
        'cwginstocksettings'          => array(
            'success_sub_subject', 'success_sub_message', 'instock_mail_subject', 'instock_mail_message',
        ),
    );
    foreach ( array(
        'customer_processing_order', 'customer_completed_order', 'customer_invoice',
        'customer_new_account', 'customer_reset_password', 'customer_on_hold_order',
        'customer_refunded_order', 'customer_note', 'customer_failed_order',
        'customer_cancelled_order', 'new_order', 'cwg_bis_subscription', 'cwg_bis_instock',
    ) as $id ) {
        $options[ 'woocommerce_' . $id . '_settings' ] = array(
            'subject', 'heading', 'additional_content', 'subject_paid', 'heading_paid',
            'subject_partial', 'heading_partial', 'subject_full', 'heading_full',
            'subject_downloadable', 'heading_downloadable',
        );
    }
    return $options;
}

// Read stored originals without triggering WPML's option filters in the admin language.
function candidates() {
    global $wpdb;
    $rows = array();
    foreach ( fields() as $option => $keys ) {
        $raw = $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $option ) );
        if ( $wpdb->last_error ) {
            wp_die( 'Nie można odczytać ustawień WordPressa.' );
        }
        $data = maybe_unserialize( $raw );
        foreach ( $keys as $key ) {
            $value = '' === $key ? $data : ( is_array( $data ) ? ( $data[ $key ] ?? null ) : null );
            if ( ! is_string( $value ) || '' === trim( $value ) ) {
                continue;
            }
            $context = 'admin_texts_' . $option;
            $name = '' === $key ? $option : "[{$option}]{$key}";
            $rows[] = compact( 'option', 'key', 'context', 'name', 'value' );
        }
    }
    return $rows;
}

function existing( $row ) {
    global $wpdb;
    $record = $wpdb->get_row( $wpdb->prepare(
        "SELECT language, value FROM {$wpdb->prefix}icl_strings WHERE context = %s AND name = %s LIMIT 1",
        $row['context'], $row['name']
    ) );
    if ( $wpdb->last_error ) {
        wp_die( 'Nie można odczytać rejestru WPML. Sprawdź instalację String Translation.' );
    }
    return $record;
}

function configuration( $rows ) {
    $groups = array();
    foreach ( $rows as $row ) {
        $groups[ $row['option'] ][] = $row['key'];
    }
    $xml = array( '<wpml-config>', '  <admin-texts>' );
    foreach ( $groups as $option => $keys ) {
        if ( array( '' ) === $keys ) {
            $xml[] = '    <key name="' . $option . '" />';
            continue;
        }
        $xml[] = '    <key name="' . $option . '">';
        foreach ( $keys as $key ) {
            $xml[] = '      <key name="' . $key . '" />';
        }
        $xml[] = '    </key>';
    }
    $xml[] = '  </admin-texts>';
    $xml[] = '</wpml-config>';
    return implode( "\n", $xml );
}

function render() {
    if ( ! current_user_can( 'manage_options' ) ) {
        wp_die( 'Brak uprawnień.' );
    }
    if ( ! defined( 'ICL_SITEPRESS_VERSION' ) || ! defined( 'WPML_ST_VERSION' ) || false === has_action( 'wpml_register_single_string' ) ) {
        wp_die( 'Włącz WPML i WPML String Translation.' );
    }
    $apply = 'POST' === $_SERVER['REQUEST_METHOD'];
    if ( $apply ) {
        check_admin_referer( 'hvyt_register_email_strings' );
    }
    $rows = candidates();
    echo '<div class="wrap"><h1>Hvyt – e-maile WPML</h1><p>' . esc_html( home_url() ) . '</p>';
    echo '<p>Wybierz rzeczywisty język źródłowy nowych tekstów. Istniejące wpisy pozostaną bez zmian. Błędny język popraw w WPML → Tłumaczenie wyrażeń.</p>';
    echo '<p>blogname wpływa również na tytuł witryny. Puste pola i domyślne teksty wtyczek są pomijane.</p>';
    if ( ! $rows ) {
        echo '<p>Nie znaleziono zapisanych tekstów.</p></div>';
        return;
    }
    echo '<form method="post">';
    wp_nonce_field( 'hvyt_register_email_strings' );
    echo '<table class="widefat striped"><thead><tr><th>Klucz</th><th>Treść</th><th>Stan / język źródłowy</th></tr></thead><tbody>';
    $available = 0;
    $created = 0;
    $failed = 0;
    foreach ( $rows as $row ) {
        // A changed source must be reviewed again after preview.
        $id = hash( 'sha256', $row['name'] . "\0" . $row['value'] );
        $lang = $_POST['source'][ $id ] ?? '';
        $record = existing( $row );
        $status = 'Istnieje';
        if ( $apply && ! $record && in_array( $lang, array( 'pl', 'en' ), true ) ) {
            do_action( 'wpml_register_single_string', $row['context'], $row['name'], $row['value'], false, $lang );
            $record = existing( $row );
            if ( $record && $record->language === $lang && $record->value === $row['value'] ) {
                ++$created;
                $status = 'Dodano';
            } else {
                ++$failed;
                $status = 'Nie potwierdzono zapisu';
            }
        }
        echo '<tr><td><code>' . esc_html( $row['name'] ) . '</code></td><td style="white-space:pre-wrap;overflow-wrap:anywhere">' . esc_html( $row['value'] ) . '</td><td>';
        if ( $record ) {
            echo esc_html( $status . ' (' . $record->language . ')' );
            if ( $record->value !== $row['value'] ) {
                echo '<strong> Treść w WPML różni się od opcji.</strong>';
            }
        } else {
            ++$available;
            if ( 'Nie potwierdzono zapisu' === $status ) {
                echo '<strong>Nie potwierdzono zapisu</strong>';
            }
            echo '<select aria-label="' . esc_attr( $row['name'] ) . '" name="source[' . esc_attr( $id ) . ']"><option value="">Pomiń</option><option value="pl">PL</option><option value="en">EN</option></select>';
        }
        echo '</td></tr>';
    }
    echo '</tbody></table>';
    if ( $apply ) {
        printf( '<p>Dodano %d. Niepotwierdzone zapisy: %d.</p>', $created, $failed );
    }
    if ( $available ) {
        submit_button( 'Zarejestruj wybrane teksty' );
    }
    echo '</form><details><summary>XML dla wszystkich wykrytych pól (również pominiętych)</summary>';
    echo '<p>Do konfiguracji WPML skopiuj tylko potrzebne klucze. Zachowaj istniejące reguły.</p>';
    echo '<textarea readonly class="large-text code" rows="16">' . esc_textarea( configuration( $rows ) ) . '</textarea></details></div>';
}
