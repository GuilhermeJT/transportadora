package com.guilhermejt.transportadora.integracao;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.*;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("APIs de cadastro, registro inexistente e CORS")
class CadastrosApiTest extends IntegracaoBase {

    @ParameterizedTest(name = "{0}: cadastra, edita e exclui")
    @CsvSource(delimiter = '|', textBlock = """
            /usuario   | {"nome":"MARIA"}                                   | {"nome":"MARIA SILVA"}      | nome        | MARIA SILVA  |        |
            /veiculo   | {"modelo":"SCANIA","placa":"XYZ-9999"}             | {"modelo":"SCANIA R450"}    | modelo      | SCANIA R450  | placa  | XYZ-9999
            /empresa   | {"cnpj":"22222222222222","nomeEmpresa":"OFICINA"}  | {"nomeEmpresa":"OFICINA 2"} | nomeEmpresa | OFICINA 2    | cnpj   | 22222222222222
            /municipio | {"nome":"Aquidauana","estado":"MT"}                | {"estado":"MS"}             | estado      | MS           | nome   | Aquidauana
            """)
    void cicloCompleto(String caminho, String novo, String edicao, String campo, String esperado, String intacto, String valorIntacto) {
        int id = criarEObterId(caminho, novo);
        assertThat(put(caminho + "/" + id, edicao).getStatusCode()).isEqualTo(HttpStatus.OK);

        JsonNode r = buscar(caminho + "/" + id);
        assertThat(r.get(campo).asText()).isEqualTo(esperado);
        if (intacto != null) assertThat(r.get(intacto).asText()).isEqualTo(valorIntacto);

        assertThat(delete(caminho + "/" + id).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(get(caminho + "/" + id).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void fazendaMudaONomeSemPerderDonoEMunicipio() {
        assertThat(put("/fazenda/" + origem, "{\"nome_fazenda\":\"SANTA FÉ\"}").getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode f = buscar("/fazenda/" + origem);
        assertThat(f.get("nome_fazenda").asText()).isEqualTo("SANTA FÉ");
        assertThat(f.at("/dono/nome").asText()).isEqualTo("CLIENTE BOI GORDO");
        assertThat(f.at("/municipio/nome").asText()).isEqualTo("Anastácio");
    }

    @ParameterizedTest(name = "GET {0}/99999 devolve 404")
    @ValueSource(strings = {"/viagem", "/despesa", "/abastecimento", "/usuario", "/veiculo", "/empresa", "/municipio", "/fazenda", "/condicao"})
    void consultaInexistenteDa404(String caminho) {
        assertThat(get(caminho + "/99999").getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @ParameterizedTest(name = "PUT {0}/99999 devolve 404 e não cria nada")
    @CsvSource({"/viagem,viagem", "/despesa,despesa_geral", "/abastecimento,abastecimento", "/usuario,pessoa",
            "/veiculo,veiculo", "/empresa,empresa", "/municipio,municipio", "/fazenda,fazenda"})
    void editarInexistenteDa404(String caminho, String tabela) {
        int antes = quantidade(tabela);
        assertThat(put(caminho + "/99999", "{}").getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(quantidade(tabela)).isEqualTo(antes);
    }

    @Test
    void naoAceitaDuasEmpresasComOMesmoCnpj() {
        assertThat(post("/empresa", "{\"cnpj\":\"11111111111111\",\"nomeEmpresa\":\"REPETIDA\"}").getStatusCode().isError()).isTrue();
        assertThat(quantidade("empresa")).isEqualTo(1);
    }

    @Test
    void naoExcluiCadastroQueEstaEmUso() {
        criarEObterId("/despesa", """
            {"dataDespesa":"2026-11-05","veiculo":{"id":%d},"motorista":{"id":%d},"empresa":{"id":%d},"descricao":"X","nf":1,"valor":10}
            """.formatted(caminhao, itamar, empresa));

        assertThat(delete("/veiculo/" + caminhao).getStatusCode().isError()).isTrue();
        assertThat(delete("/usuario/" + itamar).getStatusCode().isError()).isTrue();
        assertThat(delete("/empresa/" + empresa).getStatusCode().isError()).isTrue();

        assertThat(buscar("/veiculo/" + caminhao).get("placa").asText()).isEqualTo("HSI-0965");
        assertThat(quantidade("despesa_geral")).isEqualTo(1);
    }

    @ParameterizedTest(name = "CORS de {0} liberado: {1}")
    @CsvSource({"http://localhost:5500,true", "http://127.0.0.1:5500,true", "http://site-estranho.com,false"})
    void corsSoParaOFront(String origemHttp, boolean liberado) throws Exception {
        // usa o HttpClient do Java: o RestTemplate não deixa mandar o cabeçalho Origin
        var req = java.net.http.HttpRequest.newBuilder(java.net.URI.create(http.getRootUri() + "/viagem/1"))
                .header("Origin", origemHttp).header("Access-Control-Request-Method", "PUT")
                .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody()).build();
        var resp = java.net.http.HttpClient.newHttpClient().send(req, java.net.http.HttpResponse.BodyHandlers.discarding());
        assertThat(resp.headers().firstValue("Access-Control-Allow-Origin").orElse(null)).isEqualTo(liberado ? origemHttp : null);
        assertThat(resp.statusCode()).isEqualTo(liberado ? 200 : 403);
    }
}
